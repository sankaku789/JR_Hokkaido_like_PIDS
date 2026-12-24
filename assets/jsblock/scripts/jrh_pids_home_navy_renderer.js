/* JR北海道風ホーム発車標。 */

include(Resources.id("jsblock:scripts/jrh_pids_common.js"));

const jrhHomeMessageSwitchIntervalMs = 15000;
const jrhPreviousStationDepartureDefaultText = "隣の駅を出ました。";
const jrhPreviousStationBlinkCount = 4;
const JRH_HOME_CANVAS_TARGET_HEIGHT = 240;

/** ホーム発車標全体を描画する。 */
function jrhHomeRender(ctx, state, pids, theme) {
    let w = pids.width;
    let h = pids.height;

    let previousStationDepartureText = SCRIPT_INPUT.previousStationDepartureText == null
        ? jrhPreviousStationDepartureDefaultText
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
    let previousDepartureBlinkDuration = previousDepartureBlinkCycleMs * jrhPreviousStationBlinkCount;

    // 個別render時刻ではなく、次の共通ONサイクル境界から開始して駅内のPIDSを同期する。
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
        : jrhHomeMessageSwitchIntervalMs;
    let messageCycleElapsed = currentTimeMs %
        (jrhHomeMessageSwitchIntervalMs + secondMessageDurationMs);
    let showAlternatingMessage = hasSecondMessage &&
        messageCycleElapsed >= jrhHomeMessageSwitchIntervalMs;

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
                ? (messageCycleElapsed - jrhHomeMessageSwitchIntervalMs) / secondMessageDurationMs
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
        rowModels.push(jrhHomeBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay));
    }

    let canvasSize = jrhComputeCanvasSize(w, h, JRH_HOME_CANVAS_TARGET_HEIGHT);
    let canvas = jrhEnsureCanvas(state, canvasSize.width, canvasSize.height);
    let staticKey = jrhHomeBuildCacheKey(canvasSize, theme, headerText, platformHidden, rowModels, false);
    let cacheKey = jrhHomeBuildCacheKey(canvasSize, theme, headerText, platformHidden, rowModels, true);
    if(staticKey != state.jrhCanvasStaticKey) {
        jrhHomePaintCanvas(canvas, theme, headerText, rowModels);
        canvas.upload();
        state.jrhCanvasStaticKey = staticKey;
        state.jrhCanvasKey = cacheKey;
    } else if(cacheKey != state.jrhCanvasKey) {
        jrhHomePaintMarqueeRows(canvas, theme, rowModels);
        state.jrhCanvasKey = cacheKey;
    }

    jrhDrawCanvas(ctx, "Home PIDS canvas", canvas, w, h, jrhHomeGetLedRects(canvas));
}

/** ホーム発車標のLED発光領域（キャンバス座標）を返す。 */
function jrhHomeGetLedRects(canvas) {
    let sx = canvas.width / 160.0;
    let sy = canvas.height / 48.0;
    const HEADER_HEIGHT = 12.5;
    const ROW_HEIGHT = 15.2;
    const ROW_GAP = 2.6;
    const SIDE_MARGIN = 6.5;
    let ledX = Math.round(SIDE_MARGIN * sx);
    let ledW = Math.round((160.0 - SIDE_MARGIN * 2) * sx);
    let ledH = Math.round(ROW_HEIGHT * sy);
    let rects = [];
    for(let row = 0; row < 2; row++) {
        rects.push({
            x: ledX,
            y: Math.round((HEADER_HEIGHT + row * (ROW_HEIGHT + ROW_GAP)) * sy),
            w: ledW,
            h: ledH
        });
    }
    return rects;
}

/** ホーム発車標の1行分の表示モデルを組み立てる。 */
function jrhHomeBuildArrivalModel(arrival, platformHidden, theme, languageIndex, showDelay) {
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

/** ホーム発車標の再描画判定用キャッシュキーを生成する。 */
function jrhHomeBuildCacheKey(canvasSize, theme, headerText, platformHidden, rowModels, includeTick) {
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

/** ホーム発車標のマーキー行だけを部分再描画・部分アップロードする。 */
function jrhHomePaintMarqueeRows(canvas, theme, rowModels) {
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let sx = cw / 160.0;
    let sy = ch / 48.0;
    let unit = Math.min(sx, sy);
    const HEADER_HEIGHT = 12.5;
    const ROW_HEIGHT = 15.2;
    const ROW_GAP = 2.6;
    const SIDE_MARGIN = 6.5;

    let useSerif = Boolean(theme.showRouteColor);
    let ledX = Math.round(SIDE_MARGIN * sx);
    let ledW = Math.round((160.0 - SIDE_MARGIN * 2) * sx);
    let ledH = Math.round(ROW_HEIGHT * sy);
    let rowSx = ledW / 155.0;
    let textFont = jrhGetDotFont(10.0 * unit, useSerif);
    let insetThickness = Math.max(2, Math.round(0.35 * unit));

    for(let row = 0; row < 2; row++) {
        let model = rowModels[row];
        if(model == null || model.kind != "message" || !model.scroll) {
            continue;
        }
        let rowY = Math.round((HEADER_HEIGHT + row * (ROW_HEIGHT + ROW_GAP)) * sy);
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);
        jrhDrawCanvasMarqueeText(g, model.text, model.color,
            ledX + 1.0 * rowSx, rowY, ledW - 2.0 * rowSx, ledH, textFont, model.progress);
        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
        jrhUploadCanvasRegion(canvas, ledX, rowY, ledW, ledH);
    }
}

/** ホーム発車標をGraphicsTextureへ描画する。 */
function jrhHomePaintCanvas(canvas, theme, headerText, rowModels) {
    let g = canvas.graphics;
    let cw = canvas.width;
    let ch = canvas.height;
    let sx = cw / 160.0;
    let sy = ch / 48.0;
    let unit = Math.min(sx, sy);
    const HEADER_HEIGHT = 12.5;
    const ROW_HEIGHT = 15.2;
    const ROW_GAP = 2.6;
    const SIDE_MARGIN = 6.5;

    jrhConfigureGraphics(g);

    g.setColor(jrhAwtColor(theme.background));
    g.fillRect(0, 0, cw, ch);

    // 上部案内ヘッダーは全筐体SansSerif、LED部は3色=JFドットAyuゴシック20 / フルカラー=KHドット日比谷24を使用。
    let useSerif = Boolean(theme.showRouteColor);
    let ledX = Math.round(SIDE_MARGIN * sx);
    let ledW = Math.round((160.0 - SIDE_MARGIN * 2) * sx);
    let headerFont = jrhGetAwtFont(java.awt.Font.BOLD, 9.0 * unit, false);
    jrhDrawCanvasText(g, headerText, theme.header,
        ledX, 1.4 * sy, ledW, 9.6 * sy, headerFont, "left", true);

    let ledH = Math.round(ROW_HEIGHT * sy);
    let textFont = jrhGetDotFont(10.0 * unit, useSerif);
    let clockFont = jrhGetDotFont(11.2 * unit, useSerif);
    let trackFont = jrhGetDotFont(4.2 * unit, useSerif);
    let insetThickness = Math.max(2, Math.round(0.35 * unit));

    for(let row = 0; row < 2; row++) {
        let rowY = Math.round((HEADER_HEIGHT + row * (ROW_HEIGHT + ROW_GAP)) * sy);
        g.setColor(jrhAwtColor(COLOR_LED_PANEL_BG));
        g.fillRect(ledX, rowY, ledW, ledH);

        let model = rowModels[row];
        if(model != null) {
            jrhHomePaintLedRow(g, model, ledX, ledW, rowY, ledH, sy, textFont, clockFont, trackFont);
        }

        jrhApplyLedEffects(g, ledX, rowY, ledW, ledH, JRH_LED_MATRIX_ROWS);
        jrhDrawLedPanelInset(g, ledX, rowY, ledW, ledH, insetThickness);
    }
}

/** ホーム発車標のLED1行分を描画する。 */
function jrhHomePaintLedRow(g, model, ledX, ledW, rowY, rowHeight, sy, textFont, clockFont, trackFont) {
    let sx = ledW / 155.0;
    if(model.kind == "notice") {
        jrhDrawLedText(g, model.text, model.color,
            ledX + 1.5 * sx, rowY, ledW - 3.0 * sx, rowHeight, textFont, "left", true);
        return;
    }

    if(model.kind == "message") {
        if(model.scroll) {
            jrhDrawCanvasMarqueeText(g, model.text, model.color,
                ledX + 1.0 * sx, rowY, ledW - 2.0 * sx, rowHeight, textFont, model.progress);
        } else {
            jrhDrawLedText(g, model.text, model.color,
                ledX + 1.5 * sx, rowY, ledW - 3.0 * sx, rowHeight, textFont, "left", true);
        }
        return;
    }

    if(model.kind == "outOfService") {
        let isEnglish = jrhIsLatinText(model.text);
        jrhDrawLedText(g, model.text, model.color,
            ledX + 1.5 * sx, rowY, 52 * sx, rowHeight, textFont, "left", true);
        if(model.platform != "") {
            if(isEnglish) {
                jrhDrawTrackNoLabel(g, model.platformColor,
                    ledX + 133.5 * sx, rowY + rowHeight * 0.08, 11.5 * sx, rowHeight * 0.84, trackFont);
            }
            jrhDrawLedText(g, model.platform, model.platformColor,
                ledX + 145.5 * sx, rowY, 8 * sx, rowHeight, clockFont, "right", true);
        }
        return;
    }

    if(model.kind == "arrival") {
        let routeText = model.routeNumber;
        let destText = model.destination;
        let isEnglish = jrhIsLatinText(model.routeNumber) || jrhIsLatinText(model.destination);

        if(model.routeBgColor != null) {
            g.setColor(jrhAwtColor(jrhAdjustRouteLedColor(model.routeBgColor)));
            g.fillRect(Math.round(ledX + 0.7 * sx), Math.round(rowY + 0.7 * sy),
                Math.round(52 * sx), Math.round(rowHeight - 1.4 * sy));
        }

        jrhDrawLedText(g, routeText, model.routeColor,
            ledX + 1.7 * sx, rowY, 50 * sx, rowHeight, textFont, "left", true);
        jrhDrawLedText(g, model.departure, model.departureColor,
            ledX + 55.5 * sx, rowY, 31 * sx, rowHeight, clockFont, "left", true);

        let showTrackNo = !model.platformHidden && model.platform != "" && isEnglish;
        let destinationWidth = model.platformHidden
            ? 64 * sx
            : (showTrackNo ? 42 * sx : 52 * sx);
        jrhDrawLedText(g, destText, model.destinationColor,
            ledX + 89.0 * sx, rowY, destinationWidth, rowHeight, textFont, "left", true);

        if(!model.platformHidden && model.platform != "") {
            if(showTrackNo) {
                jrhDrawTrackNoLabel(g, model.platformColor,
                    ledX + 133.0 * sx, rowY + rowHeight * 0.08, 12 * sx, rowHeight * 0.84, trackFont);
            }
            jrhDrawLedText(g, model.platform, model.platformColor,
                ledX + 145.5 * sx, rowY, 8 * sx, rowHeight, clockFont, "right", true);
        }
    }
}

/** ホーム発車標の描画状態を初期化する。 */
function create(ctx, state, pids) {
}

/** ScriptInputの配色モードでホーム発車標を描画する。 */
function render(ctx, state, pids) {
    jrhHomeRender(ctx, state, pids, jrhGetConfiguredTheme("navy"));
}

/** ホーム発車標の描画資源を解放する。 */
function dispose(ctx, state, pids) {
    jrhDisposeCanvas(state);
}
