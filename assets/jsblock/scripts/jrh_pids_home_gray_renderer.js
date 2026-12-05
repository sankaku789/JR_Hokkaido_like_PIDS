/* JR北海道風 枠付きホーム発車標。 */

include(Resources.id("jsblock:scripts/jrh_pids_common.js"));

const jrhHomeFrameMessageSwitchIntervalMs = 15000;
const jrhHomeFramePreviousStationDepartureDefaultText = "隣の駅を出ました。";
const jrhHomeFramePreviousStationBlinkCount = 4;
const HOME_FRAME_BG_FALLBACK = 0x1E1E1E;
const HOME_FRAME_HEADER_BG = 0xFFFFFF;
const HOME_FRAME_BORDER_COLOR = 0x050505;

/** 角丸風の矩形を描画する。 */
function jrhHomeFrameDrawRoundedRect(ctx, comment, x, y, width, height, radius, color) {
    let r = Math.min(radius, width / 2, height / 2);
    if(r <= 0.1) {
        rectangle(ctx, comment, x, y, width, height, color);
        return;
    }
    rectangle(ctx, comment + " center", x + r, y, width - r * 2, height, color);
    rectangle(ctx, comment + " left", x, y + r, r, height - r * 2, color);
    rectangle(ctx, comment + " right", x + width - r, y + r, r, height - r * 2, color);
}

/** 矩形の枠線（4辺）を描画する。 */
function jrhHomeFrameDrawBorder(ctx, comment, x, y, width, height, thickness, color) {
    rectangle(ctx, comment + " top", x, y, width, thickness, color);
    rectangle(ctx, comment + " bottom", x, y + height - thickness, width, thickness, color);
    rectangle(ctx, comment + " left", x, y, thickness, height, color);
    rectangle(ctx, comment + " right", x + width - thickness, y, thickness, height, color);
}

/** 枠付きホーム発車標全体を描画する。 */
function jrhHomeFrameRender(ctx, state, pids, theme) {
    let w = pids.width;
    let h = pids.height;
    let sx = w / 160.0;
    let sy = h / 48.0;
    let unit = Math.min(sx, sy);

    const FRAME_MARGIN_X = 2.5 * sx;
    const FRAME_MARGIN_Y = 1.8 * sy;
    const BORDER_THICKNESS = Math.max(0.5, 0.7 * unit);
    const CONTENT_PAD_X = 5.0 * sx;
    const HEADER_TOP = 3.2 * sy;
    const HEADER_HEIGHT = 8.8 * sy;
    const HEADER_HEIGHT_TOTAL = 14 * sy;
    const ROW_HEIGHT = 13 * sy;
    const ROW_GAP = 4 * sy;

    let contentX = CONTENT_PAD_X;
    let contentWidth = w - CONTENT_PAD_X * 2;
    let rowsTop = HEADER_HEIGHT_TOTAL;
    let rowHeight = ROW_HEIGHT;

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
    rectangle(ctx, "Home frame background", 0, 0, w, h, bgColor);

    jrhHomeFrameDrawBorder(ctx, "Home frame inner border",
        FRAME_MARGIN_X, FRAME_MARGIN_Y,
        w - FRAME_MARGIN_X * 2, h - FRAME_MARGIN_Y * 2,
        BORDER_THICKNESS, HOME_FRAME_BORDER_COLOR);

    jrhHomeFrameDrawRoundedRect(ctx, "Home frame header bar",
        contentX, HEADER_TOP, contentWidth, HEADER_HEIGHT,
        1.2 * unit, HOME_FRAME_HEADER_BG);

    let headerMessage = pids.getCustomMessage(0);
    if(headerMessage == null || headerMessage.trim() == "") {
        headerMessage = SCRIPT_INPUT.directionText;
    }
    let headerScale = 0.78 * unit;
    let headerTextY = HEADER_TOP + Math.max(0.3, (HEADER_HEIGHT - 9 * headerScale) / 2);
    drawText(ctx, "Home frame header message", currentLanguage(headerMessage, languageIndex), COLOR_BLACK,
        contentX + contentWidth / 2, headerTextY, contentWidth - 4 * sx, 9, headerScale, "center", true);

    rectangle(ctx, "Home frame departure row 1", contentX, rowsTop, contentWidth, rowHeight, COLOR_BLACK);
    rectangle(ctx, "Home frame departure row 2", contentX, rowsTop + rowHeight + ROW_GAP, contentWidth, rowHeight, COLOR_BLACK);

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

    for(let row = 0; row < 2; row++) {
        let arrival = row < displayArrivals.length ? displayArrivals[row] : null;
        let rowY = rowsTop + row * (rowHeight + ROW_GAP);
        let noticeScale = 1.08 * unit;
        let noticeTextY = rowY + 2 * sy;

        if(row == 1 && previousDepartureMessageActive) {
            if(previousDepartureMessageVisible) {
                drawText(ctx, "Home frame previous station departure", previousStationDepartureText, theme.warning,
                    7 * sx, noticeTextY, 146 * sx, 9, noticeScale, "left", true);
            }
            continue;
        }

        if(row == 1 && arrivalWarningActive) {
            if(warningBlinkVisible) {
                drawText(ctx, "Home frame arrival warning", SCRIPT_INPUT.arrivalWarningText, theme.warning,
                    7 * sx, noticeTextY, 146 * sx, 9, noticeScale, "left", true);
            }
            continue;
        }

        if(row == 1 && hasSecondMessage && (secondRowHidden || showAlternatingMessage)) {
            let marqueeProgress = !secondRowHidden && secondMessageScrolls
                ? (messageCycleElapsed - jrhHomeFrameMessageSwitchIntervalMs) / secondMessageDurationMs
                : null;
            jrhHomeFrameDrawMessageRow(ctx, secondMessageText, rowY, sx, sy, unit, theme, marqueeProgress);
            continue;
        }

        if(arrival == null) {
            if(row == 0) {
                drawText(ctx, "Home frame no train", SCRIPT_INPUT.noTrainText, theme.noTrain,
                    7 * sx, noticeTextY, 146 * sx, 9, noticeScale, "left", true);
            }
            continue;
        }

        jrhHomeFrameDrawArrivalRow(ctx, pids, arrival, row, rowY, sx, sy, unit, theme, languageIndex, showDelay);
    }
}

/** 枠付きホーム発車標の列車情報1行を描画する。 */
function jrhHomeFrameDrawArrivalRow(ctx, pids, arrival, row, rowY, sx, sy, unit, theme, languageIndex, showDelay) {
    if(jrhIsOutOfService(arrival)) {
        let outOfServiceText = SCRIPT_INPUT.outOfServiceText == null
            ? "回送|Out Of Service" : SCRIPT_INPUT.outOfServiceText;
        drawText(ctx, "Home frame out of service " + row,
            currentLanguage(outOfServiceText, languageIndex), theme.outOfService,
            7 * sx, rowY + 2 * sy, 49 * sx, 9, 1.12 * unit, "left", true);
        if(!pids.isPlatformNumberHidden()) {
            drawText(ctx, "Home frame platform " + row, currentLanguage(arrival.platformName(), languageIndex), theme.platform,
                153 * sx, rowY + 1.3 * sy, 8 * sx, 9, 1.32 * unit, "right", "stretch");
        }
        return;
    }

    let routeNumber = currentLanguage(arrival.routeNumber(), languageIndex);
    let departure = formatClock(jrhDisplayDepartureTime(arrival));
    let destination = currentDestinationOrDelay(arrival, languageIndex, showDelay);
    let destinationColor = jrhIsDelayVisible(arrival, showDelay) ? COLOR_RED : theme.destination;
    let platform = currentLanguage(arrival.platformName(), languageIndex);

    if(theme.showRouteColor && jrhRouteNumberIsPresent(routeNumber)) {
        rectangle(ctx, "Home frame route color " + row,
            6 * sx, rowY + 1 * sy, 52 * sx, 11 * sy, arrival.routeColor());
    }

    drawText(ctx, "Home frame route number " + row, routeNumber, theme.route,
        7 * sx, rowY + 2 * sy, 49 * sx, 9, 1.12 * unit, "left", true);
    drawText(ctx, "Home frame departure " + row, departure, theme.departure,
        65 * sx, rowY + 1 * sy, 27 * sx, 9, 1.32 * unit, "left", "stretch");

    let destinationWidth = pids.isPlatformNumberHidden() ? 57 * sx : 48 * sx;
    drawText(ctx, "Home frame destination " + row, destination, destinationColor,
        96 * sx, rowY + 2 * sy, destinationWidth, 9, 1.12 * unit, "left", true);

    if(!pids.isPlatformNumberHidden()) {
        drawText(ctx, "Home frame platform " + row, platform, theme.platform,
            153 * sx, rowY + 1.3 * sy, 8 * sx, 9, 1.32 * unit, "right", "stretch");
    }
}

/** 枠付きホーム発車標の追加メッセージ行を描画する。 */
function jrhHomeFrameDrawMessageRow(ctx, message, rowY, sx, sy, unit, theme, marqueeProgress) {
    let scale = 1.08 * unit;
    let text = createPidsText("Home frame second message")
        .text(message)
        .color(theme.message)
        .pos(7 * sx, rowY + 2 * sy)
        .size((140 * sx) / scale, 9)
        .scale(scale)
        .leftAlign();
    if(Array.from(message).length >= MESSAGE_SCROLL_MIN_CHARS) {
        text.marquee(getMessageMarqueeDuration(message));
        if(marqueeProgress != null) {
            text.withMarqueeProgress(marqueeProgress);
        }
    } else {
        text.scaleXY();
    }
    text.draw(ctx);
}

/** 枠付きホーム発車標の描画状態を初期化する。 */
function create(ctx, state, pids) {
}

/** ScriptInputの配色モードで枠付きホーム発車標を描画する。 */
function render(ctx, state, pids) {
    jrhHomeFrameRender(ctx, state, pids, jrhGetConfiguredTheme());
}

/** 枠付きホーム発車標の描画資源を解放する。 */
function dispose(ctx, state, pids) {
}
