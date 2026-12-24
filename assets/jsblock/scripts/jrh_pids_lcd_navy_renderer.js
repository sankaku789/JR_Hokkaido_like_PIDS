/* JR北海道風鉄路願景LCD発車標。 */

include(Resources.id("jsblock:scripts/jrh_pids_common.js"));

const jrhLcdMessageSwitchIntervalMs = 15000;
const LCD_MESSAGE_SCROLL_MIN_CHARS = 22;
const JRH_LCD_CANVAS_TARGET_HEIGHT = 360;

/** LCD発車標全体を描画する。 */
function jrhLcdRender(ctx, state, pids, theme) {
    const ROW_COUNT = 4;
    let w = pids.width;
    let h = pids.height;
    let currentTimeMs = new Date().getTime();
    let languageSwitchIntervalMs = numberOrDefault(
        SCRIPT_INPUT.languageSwitchIntervalMs, LANGUAGE_SWITCH_INTERVAL_MS);
    let displayPhase = Math.floor(currentTimeMs / languageSwitchIntervalMs);
    let languageIndex = pids.isRowHidden(2) ? 0 : displayPhase;
    let showDelay = displayPhase % 4 >= 2;
    let platformHidden = pids.isPlatformNumberHidden();

    let headerMessage = pids.getCustomMessage(0);
    if(headerMessage == null || headerMessage.trim() == "") {
        headerMessage = SCRIPT_INPUT.directionText;
    }
    let headerText = currentLanguage(headerMessage, languageIndex);

    let displayArrivals = getTopArrivalsByDepartureTime(pids, true, 3);
    let firstArrival = displayArrivals.length > 0 ? displayArrivals[0] : null;
    let rowModels = [];
    for(let i = 0; i < ROW_COUNT; i++) {
        rowModels.push({kind: "empty"});
    }

    if(firstArrival == null) {
        rowModels[0] = {kind: "notice", text: jrhText(SCRIPT_INPUT.noTrainText), color: theme.noTrain};
    } else {
        rowModels[0] = jrhLcdBuildArrivalModel(firstArrival, platformHidden, theme, languageIndex, showDelay);
        let stopsMessage = jrhLcdGetTrainInfoMessage(firstArrival, 0, currentTimeMs);
        let stopsScroll = Array.from(stopsMessage).length >= LCD_MESSAGE_SCROLL_MIN_CHARS;
        rowModels[1] = {
            kind: "message",
            text: stopsMessage,
            color: theme.stops,
            scroll: stopsScroll,
            progress: stopsScroll ? jrhComputeMarqueeProgress(stopsMessage, currentTimeMs, null) : 0,
            tick: stopsScroll ? jrhComputeMarqueeCacheTick(stopsMessage, currentTimeMs, null) : 0
        };
    }

    for(let trainIndex = 1; trainIndex < 3; trainIndex++) {
        let arrival = trainIndex < displayArrivals.length ? displayArrivals[trainIndex] : null;
        let displayRow = trainIndex + 1;

        if(trainIndex == 2) {
            let secondMessage = pids.getCustomMessage(1);
            let hasSecondMessage = secondMessage != null && secondMessage.trim() != "";
            let secondMessageText = currentLanguage(secondMessage, languageIndex);
            let secondRowHidden = pids.isRowHidden(1);
            let secondMessageScrolls = Array.from(secondMessageText).length >= LCD_MESSAGE_SCROLL_MIN_CHARS;
            let secondMessageDurationMs = secondMessageScrolls
                ? getMessageMarqueeDuration(secondMessageText) * 1000
                : jrhLcdMessageSwitchIntervalMs;
            let messageCycleElapsed = currentTimeMs %
                (jrhLcdMessageSwitchIntervalMs + secondMessageDurationMs);
            let showMessage = hasSecondMessage && (
                secondRowHidden || messageCycleElapsed >= jrhLcdMessageSwitchIntervalMs
            );

            if(showMessage) {
                let marqueeProgress = !secondRowHidden && secondMessageScrolls
                    ? (messageCycleElapsed - jrhLcdMessageSwitchIntervalMs) / secondMessageDurationMs
                    : null;
                rowModels[displayRow] = {
                    kind: "message",
                    text: secondMessageText,
                    color: theme.message,
                    scroll: secondMessageScrolls,
                    progress: secondMessageScrolls
                        ? jrhComputeMarqueeProgress(secondMessageText, currentTimeMs, marqueeProgress) : 0,
                    tick: secondMessageScrolls
                        ? jrhComputeMarqueeCacheTick(secondMessageText, currentTimeMs, marqueeProgress) : 0
                };
                continue;
            }
        }

        if(arrival == null) {
            continue;
        }
        rowModels[displayRow] = jrhLcdBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay);
    }

    let canvasSize = jrhComputeCanvasSize(w, h, JRH_LCD_CANVAS_TARGET_HEIGHT);
    let canvas = jrhEnsureCanvas(state, canvasSize.width, canvasSize.height);
    let staticKey = jrhLcdBuildCacheKey(canvasSize, theme, headerText, platformHidden, rowModels, false);
    let cacheKey = jrhLcdBuildCacheKey(canvasSize, theme, headerText, platformHidden, rowModels, true);
    if(staticKey != state.jrhCanvasStaticKey) {
        jrhLcdPaintCanvas(canvas, w, h, theme, headerText, rowModels);
        canvas.upload();
        state.jrhCanvasStaticKey = staticKey;
        state.jrhCanvasKey = cacheKey;
    } else if(cacheKey != state.jrhCanvasKey) {
        jrhLcdPaintMarqueeRows(canvas, w, h, theme, rowModels);
        state.jrhCanvasKey = cacheKey;
    }

    jrhDrawCanvas(ctx, "LCD PIDS canvas", canvas, w, h, jrhLcdGetLedRects(canvas, w, h));
}

/** LCD発車標のLED発光領域（キャンバス座標）を返す。 */
function jrhLcdGetLedRects(canvas, pidsW, pidsH) {
    const ROW_COUNT = 4;
    let px = canvas.width / Math.max(1, Number(pidsW) || 160);
    let py = canvas.height / Math.max(1, Number(pidsH) || 72);
    let outerPaddingX = 6.5 * px;
    let outerPaddingY = 1.8 * py;
    let headerHeight = 9.8 * py;
    let rowGap = 1.4 * py;
    let rowsTop = headerHeight + outerPaddingY;
    let rowHeight = (canvas.height - rowsTop - outerPaddingY - rowGap * (ROW_COUNT - 1)) / ROW_COUNT;
    let ledX = Math.round(outerPaddingX);
    let ledW = Math.round(canvas.width - outerPaddingX * 2);
    let ledH = Math.round(rowHeight);
    let rects = [];
    for(let row = 0; row < ROW_COUNT; row++) {
        rects.push({
            x: ledX,
            y: Math.round(rowsTop + row * (rowHeight + rowGap)),
            w: ledW,
            h: ledH
        });
    }
    return rects;
}

/** LCD発車標の列車情報1行分の表示モデルを組み立てる。 */
function jrhLcdBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay) {
    let routeNumber = currentLanguage(arrival.routeNumber(), languageIndex);
    let departure = formatClock(jrhDisplayDepartureTime(arrival));
    let destination = currentDestinationOrDelay(arrival, languageIndex, showDelay);
    let destinationColor = jrhIsDelayVisible(arrival, showDelay) ? theme.warning : theme.destination;
    let platform = platformHidden ? "" : currentLanguage(arrival.platformName(), languageIndex);

    return {
        kind: "arrival",
        routeNumber: routeNumber,
        routeBgColor: theme.showRouteColor && jrhRouteNumberIsPresent(routeNumber)
            ? arrival.routeColor() : null,
        routeColor: jrhResolveRouteTextColor(theme, arrival),
        departure: departure,
        departureColor: theme.departure,
        destination: destination,
        destinationColor: destinationColor,
        platform: platform,
        platformColor: theme.platform,
        platformHidden: platformHidden
    };
}

/** LCD発車標の再描画判定用キャッシュキーを生成する。 */
function jrhLcdBuildCacheKey(canvasSize, theme, headerText, platformHidden, rowModels, includeTick) {
    let parts = [
        canvasSize.width, canvasSize.height,
        theme.background, theme.header, theme.showRouteColor ? 1 : 0,
        platformHidden ? 1 : 0, headerText
    ];
    for(let i = 0; i < rowModels.length; i++) {
        let m = rowModels[i];
        if(m.kind == "arrival") {
            parts.push("A", m.routeNumber, m.routeBgColor, m.routeColor,
                m.departure, m.departureColor, m.destination, m.destinationColor,
                m.platform, m.platformColor, m.platformHidden ? 1 : 0);
        } else if(m.kind == "message") {
            parts.push("M", m.text, m.color, m.scroll ? 1 : 0, includeTick ? m.tick : 0);
        } else if(m.kind == "notice") {
            parts.push("N", m.text, m.color);
        } else {
            parts.push("E");
        }
    }
    return parts.join("\u0001");
}

/** LCD発車標のマーキー行だけを部分再描画・部分アップロードする。 */
function jrhLcdPaintMarqueeRows(canvas, pidsW, pidsH, theme, rowModels) {
    const ROW_COUNT = 4;
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let px = cw / Math.max(1, Number(pidsW) || 160);
    let py = ch / Math.max(1, Number(pidsH) || 72);
    let outerPaddingX = 6.5 * px;
    let outerPaddingY = 1.8 * py;
    let headerHeight = 9.8 * py;
    let rowGap = 1.4 * py;
    let rowsTop = headerHeight + outerPaddingY;
    let rowHeight = (ch - rowsTop - outerPaddingY - rowGap * (ROW_COUNT - 1)) / ROW_COUNT;
    let unit = Math.min(cw / 160.0, ch / 72.0);
    let useSerif = Boolean(theme.showRouteColor);
    let ledX = Math.round(outerPaddingX);
    let ledW = Math.round(cw - outerPaddingX * 2);
    let ledH = Math.round(rowHeight);
    let rowSx = ledW / 156.0;
    let msgFont = jrhGetDotFont(9.0 * unit, useSerif);
    let insetThickness = Math.max(2, Math.round(0.32 * unit));

    for(let row = 0; row < ROW_COUNT; row++) {
        let model = rowModels[row];
        if(model == null || model.kind != "message" || !model.scroll) {
            continue;
        }
        let rowY = Math.round(rowsTop + row * (rowHeight + rowGap));
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);
        jrhDrawCanvasMarqueeText(g, model.text, model.color,
            ledX + 1.0 * rowSx, rowY, ledW - 2.0 * rowSx, ledH, msgFont, model.progress);
        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
        jrhUploadCanvasRegion(canvas, ledX, rowY, ledW, ledH);
    }
}

/** LCD発車標をGraphicsTextureへ描画する。 */
function jrhLcdPaintCanvas(canvas, pidsW, pidsH, theme, headerText, rowModels) {
    const ROW_COUNT = 4;
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let px = cw / Math.max(1, Number(pidsW) || 160);
    let py = ch / Math.max(1, Number(pidsH) || 72);
    let outerPaddingX = 6.5 * px;
    let outerPaddingY = 1.8 * py;
    let headerHeight = 9.8 * py;
    let rowGap = 1.4 * py;
    let rowsTop = headerHeight + outerPaddingY;
    let rowHeight = (ch - rowsTop - outerPaddingY - rowGap * (ROW_COUNT - 1)) / ROW_COUNT;
    let unit = Math.min(cw / 160.0, ch / 72.0);

    jrhConfigureGraphics(g);

    g.setColor(jrhAwtColor(theme.background));
    g.fillRect(0, 0, cw, ch);

    // 上部案内ヘッダーは全筐体SansSerif、LED部は3色=JFドットAyuゴシック20 / フルカラー=KHドット日比谷24を使用。
    let useSerif = Boolean(theme.showRouteColor);
    let ledX = Math.round(outerPaddingX);
    let ledW = Math.round(cw - outerPaddingX * 2);
    let headerFont = jrhGetAwtFont(java.awt.Font.BOLD, 8.0 * unit, false);
    jrhDrawCanvasText(g, headerText, theme.header,
        ledX, 1.0 * py, ledW, headerHeight, headerFont, "left", true);

    let ledH = Math.round(rowHeight);
    let textFont = jrhGetDotFont(9.8 * unit, useSerif);
    let clockFont = jrhGetDotFont(11.0 * unit, useSerif);
    let msgFont = jrhGetDotFont(9.0 * unit, useSerif);
    let trackFont = jrhGetDotFont(4.0 * unit, useSerif);
    let insetThickness = Math.max(2, Math.round(0.32 * unit));

    for(let row = 0; row < ROW_COUNT; row++) {
        let rowY = Math.round(rowsTop + row * (rowHeight + rowGap));
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);

        let model = rowModels[row];
        if(model != null) {
            jrhLcdPaintLedRow(g, model, ledX, ledW, rowY, ledH, py, textFont, clockFont, msgFont, trackFont);
        }

        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
    }
}

/** LCD発車標のLED1行分を描画する。 */
function jrhLcdPaintLedRow(g, model, ledX, ledW, rowY, rowHeight, py, textFont, clockFont, msgFont, trackFont) {
    let sx = ledW / 156.0;
    if(model.kind == "notice") {
        jrhDrawLedText(g, model.text, model.color,
            ledX + 1.5 * sx, rowY, ledW - 3.0 * sx, rowHeight, msgFont, "left", true);
        return;
    }

    if(model.kind == "message") {
        if(model.scroll) {
            jrhDrawCanvasMarqueeText(g, model.text, model.color,
                ledX + 1.0 * sx, rowY, ledW - 2.0 * sx, rowHeight, msgFont, model.progress);
        } else {
            jrhDrawLedText(g, model.text, model.color,
                ledX + 1.5 * sx, rowY, ledW - 3.0 * sx, rowHeight, msgFont, "left", true);
        }
        return;
    }

    if(model.kind == "arrival") {
        let routeText = model.routeNumber;
        let destText = model.destination;
        let isEnglish = jrhIsLatinText(model.routeNumber) || jrhIsLatinText(model.destination);

        if(model.routeBgColor != null) {
            g.setColor(jrhAwtColor(jrhAdjustRouteLedColor(model.routeBgColor)));
            g.fillRect(Math.round(ledX + 0.8 * sx), Math.round(rowY + 0.5 * py),
                Math.round(52 * sx), Math.round(rowHeight - 1.0 * py));
        }

        jrhDrawLedText(g, routeText, model.routeColor,
            ledX + 1.8 * sx, rowY, 50 * sx, rowHeight, textFont, "left", true);
        jrhDrawLedText(g, model.departure, model.departureColor,
            ledX + 56.0 * sx, rowY, 31 * sx, rowHeight, clockFont, "left", true);

        let showTrackNo = !model.platformHidden && model.platform != "" && isEnglish;
        let destinationWidth = model.platformHidden
            ? 64 * sx
            : (showTrackNo ? 42 * sx : 53 * sx);
        jrhDrawLedText(g, destText, model.destinationColor,
            ledX + 89.5 * sx, rowY, destinationWidth, rowHeight, textFont, "left", true);

        if(!model.platformHidden && model.platform != "") {
            if(showTrackNo) {
                jrhDrawTrackNoLabel(g, model.platformColor,
                    ledX + 134.0 * sx, rowY + rowHeight * 0.08, 12 * sx, rowHeight * 0.84, trackFont);
            }
            jrhDrawLedText(g, model.platform, model.platformColor,
                ledX + 146.5 * sx, rowY, 8 * sx, rowHeight, clockFont, "right", true);
        }
    }
}

/** 先発列車の編成両数と、現在駅より先の停車駅を路線終点まで列挙する。 */
function jrhLcdGetTrainInfoMessage(arrival, languageIndex, currentTimeMs) {
    let carCount = Number(arrival.carCount());
    if(!isFinite(carCount) || carCount < 0) {
        carCount = 0;
    }

    let names = [];
    let metadata = jrhGetRoutePlatformMetadata(arrival, currentTimeMs);
    if(metadata != null) {
        let previousName = "";
        for(let i = 0; i < metadata.followingStationNames.length; i++) {
            let name = currentLanguage(metadata.followingStationNames[i], languageIndex);
            if(name != "" && name != previousName) {
                names.push(name);
                previousName = name;
            }
        }
    }

    if(names.length == 0) {
        let destination = currentDestination(arrival, languageIndex);
        if(destination != "") {
            names.push(destination);
        }
    }

    let message = "この列車は" + carCount + "両編成です。";
    if(names.length > 0) {
        message += "停車駅は" + names.join("・") + "です。";
    }
    return message;
}

/** LCD発車標の描画状態を初期化する。 */
function create(ctx, state, pids) {
}

/** ScriptInputの配色モードでLCD発車標を描画する。 */
function render(ctx, state, pids) {
    jrhLcdRender(ctx, state, pids, jrhGetConfiguredTheme("navy"));
}

/** LCD発車標の描画資源を解放する。 */
function dispose(ctx, state, pids) {
    jrhDisposeCanvas(state);
}
