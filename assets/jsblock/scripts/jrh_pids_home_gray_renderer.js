/* JR北海道風 枠付きホーム発車標。 */

include(Resources.id("jsblock:scripts/jrh_pids_common.js"));

const jrhHomeFrameMessageSwitchIntervalMs = 15000;
const jrhHomeFramePreviousStationDepartureDefaultText = "隣の駅を出ました。";
const jrhHomeFramePreviousStationBlinkCount = 4;
const HOME_FRAME_BG_FALLBACK = 0x1E1E1E;
const HOME_FRAME_HEADER_BG = 0xD8DCE0;
const HOME_FRAME_BORDER_COLOR = 0x050505;
const JRH_HOME_FRAME_CANVAS_TARGET_HEIGHT = 240;

/** 枠付きホーム発車標全体を描画する。 */
function jrhHomeFrameRender(ctx, state, pids, theme) {
    let w = pids.width;
    let h = pids.height;

    let previousStationDepartureText = SCRIPT_INPUT.previousStationDepartureText == null
        ? jrhHomeFramePreviousStationDepartureDefaultText
        : String(SCRIPT_INPUT.previousStationDepartureText);
    let arrivalWarningSeconds = numberOrDefault(SCRIPT_INPUT.arrivalWarningSeconds, 25);
    let warningBlinkIntervalMs = numberOrDefault(SCRIPT_INPUT.arrivalWarningBlinkIntervalMs, 500);
    let currentTimeMs = new Date().getTime();
    let languageSwitchIntervalMs = numberOrDefault(
        SCRIPT_INPUT.languageSwitchIntervalMs, LANGUAGE_SWITCH_INTERVAL_MS);
    let displayPhase = Math.floor(currentTimeMs / languageSwitchIntervalMs);
    let languageIndex = pids.isRowHidden(2) ? 0 : displayPhase;
    let showDelay = displayPhase % 4 >= 2;
    let displayArrivals = getTopArrivalsByDepartureTime(pids, false, 2);
    let firstArrival = pids.arrivals().get(0);
    let arrivalNoticeEnabled = !pids.isRowHidden(0);

    let trackedArrivals = displayArrivals.slice(0, 2);
    if(firstArrival != null) {
        trackedArrivals.push(firstArrival);
    }
    try {
        updatePreviousStationDepartureCache(trackedArrivals, state, currentTimeMs);
    } catch(e) {
    }

    let arrivalWarningDueAt = firstArrival == null
        ? null
        : firstArrival.arrivalTime() - arrivalWarningSeconds * 1000;
    let arrivalWarningActive = arrivalNoticeEnabled &&
        firstArrival != null &&
        firstArrival.arrivalTime() > currentTimeMs &&
        currentTimeMs >= arrivalWarningDueAt;
    let warningBlinkVisible = Math.floor(currentTimeMs / warningBlinkIntervalMs) % 2 == 0;

    let previousDepartureRecord = getPreviousStationDepartureRecord(firstArrival, state);
    let previousDepartureTime = previousDepartureRecord == null
        ? null : previousDepartureRecord.departureTimeMs;
    let previousDepartureBlinkCycleMs = warningBlinkIntervalMs * 2;
    let previousDepartureBlinkDuration = previousDepartureBlinkCycleMs * jrhHomeFramePreviousStationBlinkCount;

    if(arrivalNoticeEnabled &&
        firstArrival != null &&
        firstArrival.arrivalTime() > currentTimeMs &&
        previousDepartureRecord != null &&
        previousDepartureTime != null &&
        previousDepartureTime <= currentTimeMs &&
        !previousDepartureRecord.displayCompleted &&
        previousDepartureRecord.displayStartedAtMs == null) {
        previousDepartureRecord.displayStartedAtMs =
            Math.ceil(currentTimeMs / previousDepartureBlinkCycleMs) * previousDepartureBlinkCycleMs;
    }

    let previousDepartureDisplayElapsed =
        previousDepartureRecord == null || previousDepartureRecord.displayStartedAtMs == null
            ? -1
            : currentTimeMs - previousDepartureRecord.displayStartedAtMs;

    if(previousDepartureRecord != null &&
        previousDepartureRecord.displayStartedAtMs != null &&
        !previousDepartureRecord.displayCompleted &&
        previousDepartureDisplayElapsed >= previousDepartureBlinkDuration) {
        previousDepartureRecord.displayCompleted = true;
    }

    let previousDepartureMessageActive = arrivalNoticeEnabled &&
        firstArrival != null &&
        firstArrival.arrivalTime() > currentTimeMs &&
        previousDepartureRecord != null &&
        previousDepartureTime != null &&
        previousDepartureTime <= currentTimeMs &&
        previousDepartureRecord.displayStartedAtMs != null &&
        currentTimeMs >= previousDepartureRecord.displayStartedAtMs &&
        !previousDepartureRecord.displayCompleted;
    let previousDepartureMessageVisible = previousDepartureMessageActive &&
        Math.floor(currentTimeMs / warningBlinkIntervalMs) % 2 == 0;

    let bgColor = parseColor(SCRIPT_INPUT.backgroundColor, HOME_FRAME_BG_FALLBACK);

    let headerMessage = pids.getCustomMessage(0);
    if(headerMessage == null || headerMessage.trim() == "") {
        headerMessage = SCRIPT_INPUT.directionText;
    }
    let headerText = currentLanguage(headerMessage, languageIndex);

    let secondMessage = pids.getCustomMessage(1);
    let hasSecondMessage = secondMessage != null && secondMessage.trim() != "";
    let secondRowHidden = pids.isRowHidden(1);
    let secondMessageText = currentLanguage(secondMessage, languageIndex);
    let secondMessageScrolls = Array.from(secondMessageText).length >= MESSAGE_SCROLL_MIN_CHARS;
    let secondMessageDurationMs = secondMessageScrolls
        ? getMessageMarqueeDuration(secondMessageText) * 1000
        : jrhHomeFrameMessageSwitchIntervalMs;
    let messageCycleElapsed = currentTimeMs %
        (jrhHomeFrameMessageSwitchIntervalMs + secondMessageDurationMs);
    let showAlternatingMessage = hasSecondMessage &&
        messageCycleElapsed >= jrhHomeFrameMessageSwitchIntervalMs;

    let platformHidden = pids.isPlatformNumberHidden();
    let rowModels = [];
    for(let row = 0; row < 2; row++) {
        let arrival = row < displayArrivals.length ? displayArrivals[row] : null;
        if(row == 1 && previousDepartureMessageActive) {
            rowModels.push(previousDepartureMessageVisible
                ? {kind: "notice", text: previousStationDepartureText, color: theme.warning}
                : {kind: "empty"});
            continue;
        }
        if(row == 1 && arrivalWarningActive) {
            rowModels.push(warningBlinkVisible
                ? {kind: "notice", text: jrhText(SCRIPT_INPUT.arrivalWarningText), color: theme.warning}
                : {kind: "empty"});
            continue;
        }
        if(row == 1 && hasSecondMessage && (secondRowHidden || showAlternatingMessage)) {
            let marqueeProgress = !secondRowHidden && secondMessageScrolls
                ? (messageCycleElapsed - jrhHomeFrameMessageSwitchIntervalMs) / secondMessageDurationMs
                : null;
            let scroll = secondMessageScrolls;
            rowModels.push({
                kind: "message",
                text: secondMessageText,
                color: theme.message,
                scroll: scroll,
                progress: scroll ? jrhComputeMarqueeProgress(secondMessageText, currentTimeMs, marqueeProgress) : 0,
                tick: scroll ? jrhComputeMarqueeCacheTick(secondMessageText, currentTimeMs, marqueeProgress) : 0
            });
            continue;
        }
        if(arrival == null) {
            rowModels.push(row == 0
                ? {kind: "notice", text: jrhText(SCRIPT_INPUT.noTrainText), color: theme.noTrain}
                : {kind: "empty"});
            continue;
        }
        rowModels.push(jrhHomeFrameBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay));
    }

    let canvasSize = jrhComputeCanvasSize(w, h, JRH_HOME_FRAME_CANVAS_TARGET_HEIGHT);
    let canvas = jrhEnsureCanvas(state, canvasSize.width, canvasSize.height);
    let staticKey = jrhHomeFrameBuildCacheKey(canvasSize, bgColor, theme, headerText, platformHidden, rowModels, false);
    let cacheKey = jrhHomeFrameBuildCacheKey(canvasSize, bgColor, theme, headerText, platformHidden, rowModels, true);
    if(staticKey != state.jrhCanvasStaticKey) {
        jrhHomeFramePaintCanvas(canvas, bgColor, theme, headerText, platformHidden, rowModels);
        canvas.upload();
        state.jrhCanvasStaticKey = staticKey;
        state.jrhCanvasKey = cacheKey;
    } else if(cacheKey != state.jrhCanvasKey) {
        jrhHomeFramePaintMarqueeRows(canvas, rowModels);
        state.jrhCanvasKey = cacheKey;
    }

    jrhDrawCanvas(ctx, "Home frame PIDS canvas", canvas, w, h, jrhHomeFrameGetLedRects(canvas));
}

/** 枠付きホーム発車標のLED発光領域（キャンバス座標）を返す。 */
function jrhHomeFrameGetLedRects(canvas) {
    let sx = canvas.width / 160.0;
    let sy = canvas.height / 48.0;
    const CONTENT_PAD_X = 10.5 * sx;
    const HEADER_HEIGHT_TOTAL = 12.6 * sy;
    const ROW_HEIGHT = 15.2 * sy;
    const ROW_GAP = 2.4 * sy;
    let ledX = Math.round(CONTENT_PAD_X);
    let ledW = Math.round(canvas.width - CONTENT_PAD_X * 2);
    let ledH = Math.round(ROW_HEIGHT);
    let rects = [];
    for(let row = 0; row < 2; row++) {
        rects.push({
            x: ledX,
            y: Math.round(HEADER_HEIGHT_TOTAL + row * (ROW_HEIGHT + ROW_GAP)),
            w: ledW,
            h: ledH
        });
    }
    return rects;
}

/** 枠付きホーム発車標の1行分の表示モデルを組み立てる。 */
function jrhHomeFrameBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay) {
    if(jrhIsOutOfService(arrival)) {
        let outOfServiceText = SCRIPT_INPUT.outOfServiceText == null
            ? "回送|Out Of Service" : SCRIPT_INPUT.outOfServiceText;
        return {
            kind: "outOfService",
            text: currentLanguage(outOfServiceText, languageIndex),
            color: theme.outOfService,
            platform: platformHidden ? "" : currentLanguage(arrival.platformName(), languageIndex),
            platformColor: theme.platform
        };
    }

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

/** 枠付きホーム発車標の再描画判定用キャッシュキーを生成する。 */
function jrhHomeFrameBuildCacheKey(canvasSize, bgColor, theme, headerText, platformHidden, rowModels, includeTick) {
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
        } else if(m.kind == "outOfService") {
            parts.push("O", m.text, m.color, m.platform, m.platformColor);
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

/** 枠付きホーム発車標のマーキー行だけを部分再描画・部分アップロードする。 */
function jrhHomeFramePaintMarqueeRows(canvas, rowModels) {
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let sx = cw / 160.0;
    let sy = ch / 48.0;
    let unit = Math.min(sx, sy);
    const CONTENT_PAD_X = 10.5 * sx;
    const HEADER_HEIGHT_TOTAL = 12.6 * sy;
    const ROW_HEIGHT = 15.2 * sy;
    const ROW_GAP = 2.4 * sy;

    let contentX = CONTENT_PAD_X;
    let contentWidth = cw - CONTENT_PAD_X * 2;
    let ledX = Math.round(contentX);
    let ledW = Math.round(contentWidth);
    let ledH = Math.round(ROW_HEIGHT);
    let rowSx = contentWidth / 154.0;
    let textFont = jrhGetDotFont(10.0 * unit, true);
    let insetThickness = Math.max(2, Math.round(0.35 * unit));

    for(let row = 0; row < 2; row++) {
        let model = rowModels[row];
        if(model == null || model.kind != "message" || !model.scroll) {
            continue;
        }
        let rowY = Math.round(HEADER_HEIGHT_TOTAL + row * (ROW_HEIGHT + ROW_GAP));
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);
        jrhDrawCanvasMarqueeText(g, model.text, model.color,
            contentX + 1 * rowSx, rowY, contentWidth - 2 * rowSx, ledH, textFont, model.progress);
        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
        jrhUploadCanvasRegion(canvas, ledX, rowY, ledW, ledH);
    }
}

/** 枠付きホーム発車標をGraphicsTextureへ描画する。 */
function jrhHomeFramePaintCanvas(canvas, bgColor, theme, headerText, platformHidden, rowModels) {
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let sx = cw / 160.0;
    let sy = ch / 48.0;
    let unit = Math.min(sx, sy);

    const FRAME_MARGIN_X = 3.2 * sx;
    const FRAME_MARGIN_Y = 1.4 * sy;
    const BORDER_THICKNESS = Math.max(1, 0.6 * unit);
    const CONTENT_PAD_X = 10.5 * sx;
    const HEADER_TOP = 2.6 * sy;
    const HEADER_HEIGHT = 8.4 * sy;
    const HEADER_HEIGHT_TOTAL = 12.6 * sy;
    const ROW_HEIGHT = 15.2 * sy;
    const ROW_GAP = 2.4 * sy;

    let contentX = CONTENT_PAD_X;
    let contentWidth = cw - CONTENT_PAD_X * 2;
    let rowsTop = HEADER_HEIGHT_TOTAL;
    let rowHeight = ROW_HEIGHT;

    jrhConfigureGraphics(g);

    g.setColor(jrhAwtColor(bgColor));
    g.fillRect(0, 0, cw, ch);

    jrhDrawRectBorder(g,
        FRAME_MARGIN_X, FRAME_MARGIN_Y,
        cw - FRAME_MARGIN_X * 2, ch - FRAME_MARGIN_Y * 2,
        BORDER_THICKNESS, HOME_FRAME_BORDER_COLOR);

    jrhFillRoundedRect(g,
        contentX, HEADER_TOP, contentWidth, HEADER_HEIGHT,
        1.1 * unit, HOME_FRAME_HEADER_BG);

    // 上部案内ヘッダーは全筐体SansSerif、LED部はKHドット日比谷24を使用する。
    let headerFont = jrhGetAwtFont(java.awt.Font.PLAIN, 6.8 * unit, false);
    jrhDrawCanvasText(g, headerText, theme.header,
        contentX + 2.5 * sx, HEADER_TOP, contentWidth - 5 * sx, HEADER_HEIGHT,
        headerFont, "center", true);

    let ledX = Math.round(contentX);
    let ledW = Math.round(contentWidth);
    let ledH = Math.round(rowHeight);
    let textFont = jrhGetDotFont(10.0 * unit, true);
    let clockFont = jrhGetDotFont(11.2 * unit, true);
    let insetThickness = Math.max(2, Math.round(0.35 * unit));

    for(let row = 0; row < 2; row++) {
        let rowY = Math.round(rowsTop + row * (rowHeight + ROW_GAP));
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);

        let model = rowModels[row];
        if(model != null) {
            jrhHomeFramePaintLedRow(g, model, rowY, ledH, contentX, contentWidth, sy, textFont, clockFont);
        }

        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
    }
}

/** 枠付きホーム発車標のLED1行分をKH Dot Kagurazaka 16で描画する。 */
function jrhHomeFramePaintLedRow(g, model, rowY, rowHeight, contentX, contentWidth, sy, textFont, clockFont) {
    let sx = contentWidth / 154.0;
    if(model.kind == "notice") {
        jrhDrawLedText(g, model.text, model.color,
            contentX + 1.5 * sx, rowY, contentWidth - 3 * sx, rowHeight, textFont, "left", true);
        return;
    }

    if(model.kind == "message") {
        if(model.scroll) {
            jrhDrawCanvasMarqueeText(g, model.text, model.color,
                contentX + 1 * sx, rowY, contentWidth - 2 * sx, rowHeight, textFont, model.progress);
        } else {
            jrhDrawLedText(g, model.text, model.color,
                contentX + 1.5 * sx, rowY, contentWidth - 3 * sx, rowHeight, textFont, "left", true);
        }
        return;
    }

    if(model.kind == "outOfService") {
        jrhDrawLedText(g, model.text, model.color,
            contentX + 1.5 * sx, rowY, 52 * sx, rowHeight, textFont, "left", true);
        if(model.platform != "") {
            jrhDrawLedText(g, model.platform, model.platformColor,
                contentX + 143 * sx, rowY, 9.5 * sx, rowHeight, clockFont, "right", true);
        }
        return;
    }

    if(model.kind == "arrival") {
        let routeText = model.routeNumber;
        let destText = model.destination;

        if(model.routeBgColor != null) {
            g.setColor(jrhAwtColor(jrhAdjustRouteLedColor(model.routeBgColor)));
            g.fillRect(Math.round(contentX + 0.8 * sx), Math.round(rowY + 0.6 * sy),
                Math.round(53 * sx), Math.round(rowHeight - 1.2 * sy));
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

/** 枠付きホーム発車標の描画状態を初期化する。 */
function create(ctx, state, pids) {
}

/** ScriptInputの配色モードで枠付きホーム発車標を描画する。 */
function render(ctx, state, pids) {
    jrhHomeFrameRender(ctx, state, pids, jrhGetConfiguredTheme("gray"));
}

/** 枠付きホーム発車標の描画資源を解放する。 */
function dispose(ctx, state, pids) {
    jrhDisposeCanvas(state);
}
