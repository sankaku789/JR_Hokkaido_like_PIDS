/* JR北海道風 枠付きコンコース向けLCD発車標。 */

include(Resources.id("jsblock:scripts/jrh_pids_common.js"));

const jrhLcdFrameMessageSwitchIntervalMs = 15000;
const LCD_FRAME_MESSAGE_SCROLL_MIN_CHARS = 22;
const LCD_FRAME_BG_FALLBACK = 0x1E1E1E;
const LCD_FRAME_HEADER_BG = 0xFFFFFF;
const LCD_FRAME_BORDER_COLOR = 0x050505;

/** 角丸風の矩形を描画する。 */
function jrhLcdFrameDrawRoundedRect(ctx, comment, x, y, width, height, radius, color) {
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
function jrhLcdFrameDrawBorder(ctx, comment, x, y, width, height, thickness, color) {
    rectangle(ctx, comment + " top", x, y, width, thickness, color);
    rectangle(ctx, comment + " bottom", x, y + height - thickness, width, thickness, color);
    rectangle(ctx, comment + " left", x, y, thickness, height, color);
    rectangle(ctx, comment + " right", x + width - thickness, y, thickness, height, color);
}

/** 枠付きLCD発車標全体を描画する。 */
function jrhLcdFrameRender(ctx, state, pids, theme) {
    let w = pids.width;
    let h = pids.height;
    let unit = Math.min(w / 160.0, h / 72.0);

    const FRAME_MARGIN_X = 3.0 * unit;
    const FRAME_MARGIN_Y = 2.5 * unit;
    const BORDER_THICKNESS = Math.max(0.5, 0.7 * unit);
    const CONTENT_PAD_X = 5.5 * unit;
    const HEADER_TOP = FRAME_MARGIN_Y + 2.2 * unit;
    const HEADER_HEIGHT = 10.0 * unit;
    const HEADER_GAP = 2.2 * unit;
    const BOTTOM_PAD = FRAME_MARGIN_Y + 2.2 * unit;
    const ROW_GAP = 1.8 * unit;
    const ROW_COUNT = 4;

    let contentX = CONTENT_PAD_X;
    let contentWidth = w - CONTENT_PAD_X * 2;
    let rowsTop = HEADER_TOP + HEADER_HEIGHT + HEADER_GAP;
    let rowHeight = (h - rowsTop - BOTTOM_PAD - ROW_GAP * (ROW_COUNT - 1)) / ROW_COUNT;

    let currentTimeMs = new Date().getTime();
    let languageSwitchIntervalMs = numberOrDefault(
        SCRIPT_INPUT.languageSwitchIntervalMs, LANGUAGE_SWITCH_INTERVAL_MS);
    let displayPhase = Math.floor(currentTimeMs / languageSwitchIntervalMs);
    let languageIndex = pids.isRowHidden(2) ? 0 : displayPhase;
    let showDelay = displayPhase % 4 >= 2;

    let bgColor = parseColor(SCRIPT_INPUT.backgroundColor, LCD_FRAME_BG_FALLBACK);
    rectangle(ctx, "LCD frame background", 0, 0, w, h, bgColor);

    jrhLcdFrameDrawBorder(ctx, "LCD frame inner border",
        FRAME_MARGIN_X, FRAME_MARGIN_Y,
        w - FRAME_MARGIN_X * 2, h - FRAME_MARGIN_Y * 2,
        BORDER_THICKNESS, LCD_FRAME_BORDER_COLOR);

    jrhLcdFrameDrawRoundedRect(ctx, "LCD frame header bar",
        contentX, HEADER_TOP, contentWidth, HEADER_HEIGHT,
        1.2 * unit, LCD_FRAME_HEADER_BG);

    let headerMessage = pids.getCustomMessage(0);
    if(headerMessage == null || headerMessage.trim() == "") {
        headerMessage = SCRIPT_INPUT.directionText;
    }
    let headerScale = 0.78 * unit;
    let headerTextY = HEADER_TOP + Math.max(0.4, (HEADER_HEIGHT - 9 * headerScale) / 2);
    drawText(ctx, "LCD frame header message", currentLanguage(headerMessage, languageIndex), COLOR_BLACK,
        contentX + contentWidth / 2, headerTextY, contentWidth - 4 * unit, 9, headerScale, "center", true);

    for(let row = 0; row < ROW_COUNT; row++) {
        let rowY = rowsTop + row * (rowHeight + ROW_GAP);
        rectangle(ctx, "LCD frame row " + row, contentX, rowY,
            contentWidth, rowHeight, COLOR_BLACK);
    }

    let displayArrivals = getTopArrivalsByDepartureTime(pids, true, 3);
    let firstArrival = displayArrivals.length > 0 ? displayArrivals[0] : null;
    let firstTrainRowY = rowsTop;
    let firstStopsRowY = rowsTop + rowHeight + ROW_GAP;

    if(firstArrival == null) {
        let noTrainScale = 0.88 * unit;
        let noTrainY = firstTrainRowY + Math.max(0.4, (rowHeight - 9 * noTrainScale) / 2);
        drawText(ctx, "LCD frame no train", SCRIPT_INPUT.noTrainText, theme.noTrain,
            contentX + 2.5 * unit, noTrainY, contentWidth - 5 * unit, 9, noTrainScale, "left", true);
    } else {
        jrhLcdFrameDrawArrivalRow(ctx, pids, firstArrival, 0, firstTrainRowY, rowHeight,
            contentX, contentWidth, unit, theme, languageIndex, showDelay);
        jrhLcdFrameDrawStopsRow(ctx, firstArrival, 0, firstStopsRowY, rowHeight,
            contentX, contentWidth, unit, theme, 0, currentTimeMs);
    }

    for(let trainIndex = 1; trainIndex < 3; trainIndex++) {
        let arrival = trainIndex < displayArrivals.length ? displayArrivals[trainIndex] : null;
        let displayRow = trainIndex + 1;
        let rowY = rowsTop + displayRow * (rowHeight + ROW_GAP);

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
                jrhLcdFrameDrawMessageRow(ctx, secondMessageText, rowY, rowHeight,
                    contentX, contentWidth, unit, theme, marqueeProgress);
                continue;
            }
        }

        if(arrival == null) {
            continue;
        }
        jrhLcdFrameDrawArrivalRow(ctx, pids, arrival, trainIndex, rowY, rowHeight,
            contentX, contentWidth, unit, theme, languageIndex, showDelay);
    }
}

/** 枠付きLCD発車標の列車情報1行を描画する。 */
function jrhLcdFrameDrawArrivalRow(ctx, pids, arrival, set, rowY, rowHeight, contentX, contentWidth, unit, theme, languageIndex, showDelay) {
    let routeNumber = currentLanguage(arrival.routeNumber(), languageIndex);
    let departure = formatClock(jrhDisplayDepartureTime(arrival));
    let destination = currentDestinationOrDelay(arrival, languageIndex, showDelay);
    let destinationColor = jrhIsDelayVisible(arrival, showDelay) ? COLOR_RED : theme.destination;
    let textY = rowY + Math.max(0.4, (rowHeight - 9 * unit) / 2);
    let sx = contentWidth / 154.0;

    if(theme.showRouteColor && jrhRouteNumberIsPresent(routeNumber)) {
        rectangle(ctx, "LCD frame route color " + set,
            contentX + 3 * sx, rowY + 0.5, 50 * sx, rowHeight - 1, arrival.routeColor());
    }

    drawText(ctx, "LCD frame route " + set, routeNumber, theme.route,
        contentX + 4 * sx, textY, 47 * sx, 9, 1.05 * unit, "left", true);
    drawText(ctx, "LCD frame departure " + set, departure, theme.departure,
        contentX + 60 * sx, textY - 0.4, 26 * sx, 9, 1.24 * unit, "left", "stretch");

    let destinationWidth = pids.isPlatformNumberHidden() ? 56 * sx : 47 * sx;
    drawText(ctx, "LCD frame destination " + set, destination, destinationColor,
        contentX + 90 * sx, textY, destinationWidth, 9, 1.05 * unit, "left", true);

    if(!pids.isPlatformNumberHidden()) {
        drawText(ctx, "LCD frame platform " + set, currentLanguage(arrival.platformName(), languageIndex), theme.platform,
            contentX + 150 * sx, textY - 0.2, 8 * sx, 9, 1.24 * unit, "right", "stretch");
    }
}

/** 枠付きLCD発車標の2段目に編成・停車駅案内を表示する。 */
function jrhLcdFrameDrawStopsRow(ctx, arrival, set, rowY, rowHeight, contentX, contentWidth, unit, theme, languageIndex, currentTimeMs) {
    let message = jrhLcdFrameGetTrainInfoMessage(arrival, languageIndex, currentTimeMs);
    let trainInfoTheme = {message: theme.stops};
    jrhLcdFrameDrawMessageRow(ctx, message, rowY, rowHeight, contentX, contentWidth, unit, trainInfoTheme, null);
}

/** 枠付きLCD発車標の追加メッセージ行を描画する。 */
function jrhLcdFrameDrawMessageRow(ctx, message, rowY, rowHeight, contentX, contentWidth, unit, theme, marqueeProgress) {
    let scale = 0.88 * unit;
    let sx = contentWidth / 154.0;
    let textY = rowY + Math.max(0.4, (rowHeight - 9 * scale) / 2);
    let text = createPidsText("LCD frame second message")
        .text(message)
        .color(theme.message)
        .pos(contentX + 3 * sx, textY)
        .size((contentWidth - 14 * sx) / scale, 9)
        .scale(scale)
        .leftAlign();
    if(Array.from(message).length >= LCD_FRAME_MESSAGE_SCROLL_MIN_CHARS) {
        text.marquee(getMessageMarqueeDuration(message));
        if(marqueeProgress != null) {
            text.withMarqueeProgress(marqueeProgress);
        }
    } else {
        text.scaleXY();
    }
    text.draw(ctx);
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
    jrhLcdFrameRender(ctx, state, pids, jrhGetConfiguredTheme());
}

/** 枠付きLCD発車標の描画資源を解放する。 */
function dispose(ctx, state, pids) {
}
