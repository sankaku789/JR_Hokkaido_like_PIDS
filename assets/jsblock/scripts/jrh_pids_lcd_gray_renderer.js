/* JR北海道風 枠付きコンコース向けLCD発車標。 */

include(Resources.id("jsblock:scripts/jrh_pids_common.js"));

const jrhLcdFrameMessageSwitchIntervalMs = 15000;
const LCD_FRAME_MESSAGE_SCROLL_MIN_CHARS = 22;
const LCD_FRAME_BG_FALLBACK = 0x1E1E1E;
const LCD_FRAME_HEADER_BG = 0xD8DCE0;
const LCD_FRAME_BORDER_COLOR = 0x050505;
const JRH_LCD_FRAME_CANVAS_TARGET_HEIGHT = 360;

/** 枠付きLCD発車標全体を描画する。 */
function jrhLcdFrameRender(ctx, state, pids, theme) {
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

    let bgColor = parseColor(SCRIPT_INPUT.backgroundColor, LCD_FRAME_BG_FALLBACK);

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
        rowModels[0] = jrhLcdFrameBuildArrivalModel(firstArrival, platformHidden, theme, languageIndex, showDelay);
        let stopsMessage = jrhLcdFrameGetTrainInfoMessage(firstArrival, 0, currentTimeMs);
        let stopsScroll = Array.from(stopsMessage).length >= LCD_FRAME_MESSAGE_SCROLL_MIN_CHARS;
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
            let secondMessageScrolls = Array.from(secondMessageText).length >= LCD_FRAME_MESSAGE_SCROLL_MIN_CHARS;
            let secondMessageDurationMs = secondMessageScrolls
                ? getMessageMarqueeDuration(secondMessageText) * 1000
                : jrhLcdFrameMessageSwitchIntervalMs;
            let messageCycleElapsed = currentTimeMs %
                (jrhLcdFrameMessageSwitchIntervalMs + secondMessageDurationMs);
            let showMessage = hasSecondMessage && (
                secondRowHidden || messageCycleElapsed >= jrhLcdFrameMessageSwitchIntervalMs
            );

            if(showMessage) {
                let marqueeProgress = !secondRowHidden && secondMessageScrolls
                    ? (messageCycleElapsed - jrhLcdFrameMessageSwitchIntervalMs) / secondMessageDurationMs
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
        rowModels[displayRow] = jrhLcdFrameBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay);
    }

    let canvasSize = jrhComputeCanvasSize(w, h, JRH_LCD_FRAME_CANVAS_TARGET_HEIGHT);
    let canvas = jrhEnsureCanvas(state, canvasSize.width, canvasSize.height);
    let staticKey = jrhLcdFrameBuildCacheKey(canvasSize, bgColor, theme, headerText, platformHidden, rowModels, false);
    let cacheKey = jrhLcdFrameBuildCacheKey(canvasSize, bgColor, theme, headerText, platformHidden, rowModels, true);
    if(staticKey != state.jrhCanvasStaticKey) {
        jrhLcdFramePaintCanvas(canvas, bgColor, theme, headerText, platformHidden, rowModels);
        canvas.upload();
        state.jrhCanvasStaticKey = staticKey;
        state.jrhCanvasKey = cacheKey;
    } else if(cacheKey != state.jrhCanvasKey) {
        jrhLcdFramePaintMarqueeRows(canvas, rowModels);
        state.jrhCanvasKey = cacheKey;
    }

    jrhDrawCanvas(ctx, "LCD frame PIDS canvas", canvas, w, h, jrhLcdFrameGetLedRects(canvas));
}

/** 枠付きLCD発車標のLED発光領域（キャンバス座標）を返す。 */
function jrhLcdFrameGetLedRects(canvas) {
    const ROW_COUNT = 4;
    let unit = Math.min(canvas.width / 160.0, canvas.height / 72.0);
    const FRAME_MARGIN_Y = 1.6 * unit;
    const CONTENT_PAD_X = 10.5 * unit;
    const HEADER_TOP = FRAME_MARGIN_Y + 1.4 * unit;
    const HEADER_HEIGHT = 8.6 * unit;
    const HEADER_GAP = 1.6 * unit;
    const BOTTOM_PAD = FRAME_MARGIN_Y + 1.4 * unit;
    const ROW_GAP = 1.2 * unit;
    let rowsTop = HEADER_TOP + HEADER_HEIGHT + HEADER_GAP;
    let rowHeight = (canvas.height - rowsTop - BOTTOM_PAD - ROW_GAP * (ROW_COUNT - 1)) / ROW_COUNT;
    let ledX = Math.round(CONTENT_PAD_X);
    let ledW = Math.round(canvas.width - CONTENT_PAD_X * 2);
    let ledH = Math.round(rowHeight);
    let rects = [];
    for(let row = 0; row < ROW_COUNT; row++) {
        rects.push({
            x: ledX,
            y: Math.round(rowsTop + row * (rowHeight + ROW_GAP)),
            w: ledW,
            h: ledH
        });
    }
    return rects;
}

/** 枠付きLCD発車標の列車情報1行分の表示モデルを組み立てる。 */
function jrhLcdFrameBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay) {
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

/** 枠付きLCD発車標の再描画判定用キャッシュキーを生成する。 */
function jrhLcdFrameBuildCacheKey(canvasSize, bgColor, theme, headerText, platformHidden, rowModels, includeTick) {
    let parts = [
        canvasSize.width, canvasSize.height,
        bgColor, theme.showRouteColor ? 1 : 0,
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

/** 枠付きLCD発車標のマーキー行だけを部分再描画・部分アップロードする。 */
function jrhLcdFramePaintMarqueeRows(canvas, rowModels) {
    const ROW_COUNT = 4;
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let unit = Math.min(cw / 160.0, ch / 72.0);
    const FRAME_MARGIN_Y = 1.6 * unit;
    const CONTENT_PAD_X = 10.5 * unit;
    const HEADER_TOP = FRAME_MARGIN_Y + 1.4 * unit;
    const HEADER_HEIGHT = 8.6 * unit;
    const HEADER_GAP = 1.6 * unit;
    const BOTTOM_PAD = FRAME_MARGIN_Y + 1.4 * unit;
    const ROW_GAP = 1.2 * unit;

    let contentX = CONTENT_PAD_X;
    let contentWidth = cw - CONTENT_PAD_X * 2;
    let rowsTop = HEADER_TOP + HEADER_HEIGHT + HEADER_GAP;
    let rowHeight = (ch - rowsTop - BOTTOM_PAD - ROW_GAP * (ROW_COUNT - 1)) / ROW_COUNT;
    let ledX = Math.round(contentX);
    let ledW = Math.round(contentWidth);
    let ledH = Math.round(rowHeight);
    let sx = contentWidth / 154.0;
    let msgFont = jrhGetDotFont(8.6 * unit, true);
    let insetThickness = Math.max(2, Math.round(0.32 * unit));

    for(let row = 0; row < ROW_COUNT; row++) {
        let model = rowModels[row];
        if(model == null || model.kind != "message" || !model.scroll) {
            continue;
        }
        let rowY = Math.round(rowsTop + row * (rowHeight + ROW_GAP));
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);
        jrhDrawCanvasMarqueeText(g, model.text, model.color,
            contentX + 1 * sx, rowY, contentWidth - 2 * sx, ledH, msgFont, model.progress);
        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
        jrhUploadCanvasRegion(canvas, ledX, rowY, ledW, ledH);
    }
}

/** 枠付きLCD発車標をGraphicsTextureへ描画する。 */
function jrhLcdFramePaintCanvas(canvas, bgColor, theme, headerText, platformHidden, rowModels) {
    const ROW_COUNT = 4;
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let unit = Math.min(cw / 160.0, ch / 72.0);

    const FRAME_MARGIN_X = 3.2 * unit;
    const FRAME_MARGIN_Y = 1.6 * unit;
    const BORDER_THICKNESS = Math.max(1, 0.6 * unit);
    const CONTENT_PAD_X = 10.5 * unit;
    const HEADER_TOP = FRAME_MARGIN_Y + 1.4 * unit;
    const HEADER_HEIGHT = 8.6 * unit;
    const HEADER_GAP = 1.6 * unit;
    const BOTTOM_PAD = FRAME_MARGIN_Y + 1.4 * unit;
    const ROW_GAP = 1.2 * unit;

    let contentX = CONTENT_PAD_X;
    let contentWidth = cw - CONTENT_PAD_X * 2;
    let rowsTop = HEADER_TOP + HEADER_HEIGHT + HEADER_GAP;
    let rowHeight = (ch - rowsTop - BOTTOM_PAD - ROW_GAP * (ROW_COUNT - 1)) / ROW_COUNT;

    jrhConfigureGraphics(g);

    g.setColor(jrhAwtColor(bgColor));
    g.fillRect(0, 0, cw, ch);

    jrhDrawRectBorder(g,
        FRAME_MARGIN_X, FRAME_MARGIN_Y,
        cw - FRAME_MARGIN_X * 2, ch - FRAME_MARGIN_Y * 2,
        BORDER_THICKNESS, LCD_FRAME_BORDER_COLOR);

    jrhFillRoundedRect(g,
        contentX, HEADER_TOP, contentWidth, HEADER_HEIGHT,
        1.1 * unit, LCD_FRAME_HEADER_BG);

    // 上部案内ヘッダーは全筐体SansSerif、LED部はKHドット日比谷24を使用する。
    let headerFont = jrhGetAwtFont(java.awt.Font.PLAIN, 6.8 * unit, false);
    jrhDrawCanvasText(g, headerText, theme.header,
        contentX + 2.5 * unit, HEADER_TOP, contentWidth - 5 * unit, HEADER_HEIGHT,
        headerFont, "center", true);

    let ledX = Math.round(contentX);
    let ledW = Math.round(contentWidth);
    let ledH = Math.round(rowHeight);
    let textFont = jrhGetDotFont(9.4 * unit, true);
    let clockFont = jrhGetDotFont(10.6 * unit, true);
    let msgFont = jrhGetDotFont(8.6 * unit, true);
    let insetThickness = Math.max(2, Math.round(0.32 * unit));

    for(let row = 0; row < ROW_COUNT; row++) {
        let rowY = Math.round(rowsTop + row * (rowHeight + ROW_GAP));
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);

        let model = rowModels[row];
        if(model != null) {
            jrhLcdFramePaintLedRow(g, model, rowY, ledH, contentX, contentWidth, unit,
                textFont, clockFont, msgFont);
        }

        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
    }
}

/** 枠付きLCD発車標のLED1行分をKH Dot Kagurazaka 16で描画する。 */
function jrhLcdFramePaintLedRow(g, model, rowY, rowHeight, contentX, contentWidth, unit, textFont, clockFont, msgFont) {
    let sx = contentWidth / 154.0;
    if(model.kind == "notice") {
        jrhDrawLedText(g, model.text, model.color,
            contentX + 1.5 * sx, rowY, contentWidth - 3 * sx, rowHeight, msgFont, "left", true);
        return;
    }

    if(model.kind == "message") {
        if(model.scroll) {
            jrhDrawCanvasMarqueeText(g, model.text, model.color,
                contentX + 1 * sx, rowY, contentWidth - 2 * sx, rowHeight, msgFont, model.progress);
        } else {
            jrhDrawLedText(g, model.text, model.color,
                contentX + 1.5 * sx, rowY, contentWidth - 3 * sx, rowHeight, msgFont, "left", true);
        }
        return;
    }

    if(model.kind == "arrival") {
        let routeText = model.routeNumber;
        let destText = model.destination;

        if(model.routeBgColor != null) {
            g.setColor(jrhAwtColor(jrhAdjustRouteLedColor(model.routeBgColor)));
            g.fillRect(Math.round(contentX + 0.8 * sx), Math.round(rowY + 0.5 * unit),
                Math.round(53 * sx), Math.round(rowHeight - 1.0 * unit));
        }

        jrhDrawLedText(g, routeText, model.routeColor,
            contentX + 1.8 * sx, rowY, 51 * sx, rowHeight, textFont, "left", true);
        jrhDrawLedText(g, model.departure, model.departureColor,
            contentX + 56.5 * sx, rowY, 29.5 * sx, rowHeight, clockFont, "right", true);

        let destinationWidth = model.platformHidden ? 62 * sx : 51 * sx;
        jrhDrawLedText(g, destText, model.destinationColor,
            contentX + 90 * sx, rowY, destinationWidth, rowHeight, textFont, "left", true);

        if(!model.platformHidden && model.platform != "") {
            jrhDrawLedText(g, model.platform, model.platformColor,
                contentX + 142.5 * sx, rowY, 10 * sx, rowHeight, clockFont, "right", true);
        }
    }
}

/** 先発列車の編成両数と、現在駅より先の停車駅を路線終点まで列挙する。 */
function jrhLcdFrameGetTrainInfoMessage(arrival, languageIndex, currentTimeMs) {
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

/** 枠付きLCD発車標の描画状態を初期化する。 */
function create(ctx, state, pids) {
}

/** ScriptInputの配色モードで枠付きLCD発車標を描画する。 */
function render(ctx, state, pids) {
    jrhLcdFrameRender(ctx, state, pids, jrhGetConfiguredTheme("gray"));
}

/** 枠付きLCD発車標の描画資源を解放する。 */
function dispose(ctx, state, pids) {
    jrhDisposeCanvas(state);
}
