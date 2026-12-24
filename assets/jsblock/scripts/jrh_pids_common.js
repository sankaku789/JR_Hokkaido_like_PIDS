/* JR北海道風 PIDS 共通処理。 */

const COLOR_BLACK = 0x000000;
const COLOR_HEADER_DARK = 0x1A1A1A;
const COLOR_LED_PANEL_BG = 0x16181A;
const COLOR_LED_DIVIDER = 0x0A0B0D;
const COLOR_LED_GLOW_ALPHA = 52;
const COLOR_WHITE = 0xF4F4FF;
const COLOR_FC_WHITE_NAVY = 0xF2F6FF;
const COLOR_FC_WHITE_GRAY = 0xF5F8FF;
const COLOR_RED = 0xFF2200;
const COLOR_GREEN = 0x26F263;
const COLOR_GREEN_GRAY = 0x33FF1A;
const COLOR_ORANGE = 0xFF9900;
const COLOR_PLATFORM_FC_NAVY = 0xFFC27A;
const COLOR_PLATFORM_FC_GRAY = 0xFFB326;
const COLOR_YELLOW = 0xFFFF00;
const WHITE_TEXTURE = "mtr:textures/block/white.png";
const PIDS_FONT = "jsblock:unifont";
const JRH_DOT_FONT_ID = "jsblock:fonts/jf_dot_ayu_20.ttf";
const JRH_DOT_FONT_FAMILY = "JF Dot Ayu Gothic 20";
const JRH_DOT_SERIF_FONT_ID = "jsblock:fonts/kh_dot_hibiya_24.ttf";
const JRH_DOT_SERIF_FONT_FAMILY = "KH Dot Hibiya 24";
const JRH_LED_MATRIX_ROWS = 24;
const JRH_LED_GRID_PITCH = 3;
const JRH_LED_BRIGHTNESS_OVERLAY_ALPHA = 84;
const JRH_LED_GRID_CORE_ALPHA = 56;
const JRH_LED_GRID_EDGE_ALPHA = 18;
const JRH_LED_QUANT_CUTOFF_SANS = 92;
const JRH_LED_QUANT_MID_SANS = 165;
const JRH_LED_QUANT_MID_ALPHA_SANS = 150;
const JRH_LED_QUANT_CUTOFF_SERIF = 58;
const JRH_LED_QUANT_MID_SERIF = 128;
const JRH_LED_QUANT_MID_ALPHA_SERIF = 175;
const JRH_LED_ROUTE_MAX_BRIGHTNESS = 125;
const JRH_CANVAS_Z_ORDER = 5;
const JRH_CANVAS_LED_Z_ORDER = 15;
const JRH_CANVAS_MAX_DIMENSION = 2048;
const LANGUAGE_SWITCH_INTERVAL_MS = 5000;
const MESSAGE_SCROLL_MIN_CHARS = 28;
const MESSAGE_MARQUEE_VIEWPORT_CHARS = 15;
const MESSAGE_MARQUEE_SECONDS_PER_CHARACTER = 0.33;
const JRH_ROUTE_METADATA_CACHE_TTL_MS = 10000;
const JRH_COMMON_CACHE_CLEANUP_INTERVAL_MS = 60 * 1000;
const jrhPreviousStationStateKeepMs = 60 * 1000;

const jrhRoutePlatformMetadataCache = {};
const jrhDestinationMatchCache = {};
const jrhAwtFontCache = {};
const jrhDotFontCache = {};
const jrhSymbolFontsCache = {};
const jrhGlyphPresenceCache = {};
const jrhLedOverlayCache = {};
const jrhMarqueeImageCache = {};
let jrhLedOverlayCacheCount = 0;
let jrhMarqueeImageCacheCount = 0;
let jrhDotFontBase = null;
let jrhDotFontLoaded = false;
let jrhDotSerifFontBase = null;
let jrhDotSerifFontLoaded = false;
let jrhCommonCacheNextCleanupMs = 0;
const jrhConfiguredThemes = {};

/** nullを空文字へ正規化する。 */
function jrhText(value) {
    return value == null ? "" : String(value);
}

/** 期限切れの共通metadata cacheを低頻度で破棄する。 */
function jrhCleanupCommonCaches(currentTimeMs) {
    if(currentTimeMs < jrhCommonCacheNextCleanupMs) {
        return;
    }
    jrhCommonCacheNextCleanupMs = currentTimeMs + JRH_COMMON_CACHE_CLEANUP_INTERVAL_MS;

    for(let key in jrhRoutePlatformMetadataCache) {
        let cached = jrhRoutePlatformMetadataCache[key];
        if(cached == null || currentTimeMs >= cached.expiresAtMs) {
            delete jrhRoutePlatformMetadataCache[key];
        }
    }
    for(let key in jrhDestinationMatchCache) {
        let cached = jrhDestinationMatchCache[key];
        if(cached == null || currentTimeMs >= cached.expiresAtMs) {
            delete jrhDestinationMatchCache[key];
        }
    }
}

/** ScriptInputの真偽値を解釈する。 */
function booleanOrDefault(value, fallback) {
    if(value == null) {
        return fallback;
    }
    if(typeof value == "boolean") {
        return value;
    }
    let text = String(value).trim().toLowerCase();
    if(text == "true" || text == "1" || text == "on" || text == "enabled" || text == "有効") {
        return true;
    }
    if(text == "false" || text == "0" || text == "off" || text == "disabled" || text == "無効") {
        return false;
    }
    return fallback;
}

/** 通常色・フルカラーおよび筐体種別に応じた配色テーマを返す。 */
function jrhGetConfiguredTheme(housingType) {
    let housing = housingType == "gray" ? "gray" : "navy";
    let fullColor = booleanOrDefault(SCRIPT_INPUT.fullColorMode, false);
    let key = housing + ":" + (fullColor ? "fc" : "3c");
    if(jrhConfiguredThemes[key] != null) {
        return jrhConfiguredThemes[key];
    }

    let theme = null;
    if(fullColor) {
        if(housing == "gray") {
            // フルカラー（ねずみ色筐体）
            theme = {
                background: parseColor(SCRIPT_INPUT.backgroundColor, 0x1E1E1E),
                showRouteColor: true,
                header: COLOR_HEADER_DARK,
                noTrain: COLOR_GREEN,
                warning: COLOR_RED,
                route: COLOR_FC_WHITE_GRAY,
                departure: COLOR_FC_WHITE_GRAY,
                destination: COLOR_FC_WHITE_GRAY,
                platform: COLOR_PLATFORM_FC_NAVY,
                message: COLOR_GREEN,
                stops: COLOR_GREEN,
                outOfService: COLOR_FC_WHITE_GRAY
            };
        } else {
            // フルカラー（紺色筐体）
            theme = {
                background: parseColor(SCRIPT_INPUT.backgroundColor, 0x000033),
                showRouteColor: true,
                header: COLOR_WHITE,
                noTrain: COLOR_GREEN,
                warning: COLOR_RED,
                route: COLOR_FC_WHITE_NAVY,
                departure: COLOR_FC_WHITE_NAVY,
                destination: COLOR_FC_WHITE_NAVY,
                platform: COLOR_PLATFORM_FC_NAVY,
                message: COLOR_GREEN,
                stops: COLOR_GREEN,
                outOfService: COLOR_FC_WHITE_NAVY
            };
        }
    } else {
        if(housing == "gray") {
            // 3色LED（ねずみ色筐体）
            theme = {
                background: parseColor(SCRIPT_INPUT.backgroundColor, 0x1E1E1E),
                showRouteColor: false,
                header: COLOR_HEADER_DARK,
                noTrain: COLOR_GREEN,
                warning: COLOR_RED,
                route: COLOR_GREEN,
                departure: COLOR_GREEN,
                destination: COLOR_GREEN,
                platform: COLOR_ORANGE,
                message: COLOR_GREEN,
                stops: COLOR_GREEN,
                outOfService: COLOR_GREEN
            };
        } else {
            // 3色LED（紺色筐体）
            theme = {
                background: parseColor(SCRIPT_INPUT.backgroundColor, 0x000033),
                showRouteColor: false,
                header: COLOR_WHITE,
                noTrain: COLOR_GREEN,
                warning: COLOR_RED,
                route: COLOR_GREEN,
                departure: COLOR_GREEN,
                destination: COLOR_GREEN,
                platform: COLOR_ORANGE,
                message: COLOR_GREEN,
                stops: COLOR_GREEN,
                outOfService: COLOR_GREEN
            };
        }
    }

    jrhConfiguredThemes[key] = theme;
    return theme;
}

/** 種別の表示色を返す。 */
function jrhResolveRouteTextColor(theme, arrival) {
    return theme.route;
}

/** PIDS用フォントを設定したテキストオブジェクトを作成する。 */
function createPidsText(comment) {
    return Text.create(comment).font(PIDS_FONT);
}

/** 多言語文字列から現在の表示言語を取り出す。 */
function currentLanguage(value, languageIndex) {
    if(value == null) {
        return "";
    }
    let parts = String(value).split("|");
    return parts[languageIndex % parts.length].trim();
}

/** 前駅案内の診断ログを同一PIDS state内で重複抑制する。 */
function jrhPreviousStationDebug(state, key, message) {
    if(state.jrhPreviousStationDebug == null) {
        state.jrhPreviousStationDebug = {};
    }
    if(state.jrhPreviousStationDebug[key] == message) {
        return;
    }
    state.jrhPreviousStationDebug[key] = message;
    console.debug("[JRHPIDS previous-station] " + message);
}

/** 前駅発車時刻と表示状態を保持するPIDSインスタンスstateを返す。 */
function getPreviousStationDepartureStore(state) {
    if(state.jrhPreviousStationDepartures == null) {
        state.jrhPreviousStationDepartures = {};
    }
    return state.jrhPreviousStationDepartures;
}

/** Arrivalの補正時刻を含めず、同じ便を継続追跡するキーを作る。 */
function getPreviousStationServiceKey(arrival) {
    return String(arrival.departureIndex()) + ":" +
        String(arrival.routeId()) + ":" +
        String(arrival.platformId()) + ":" +
        String(arrival.carCount());
}

/** 指定Arrivalの保存済み前駅発車状態を返す。 */
function getPreviousStationDepartureRecord(arrival, state) {
    if(arrival == null || arrival.terminating() || state.jrhPreviousStationDepartures == null) {
        return null;
    }
    let record = state.jrhPreviousStationDepartures[getPreviousStationServiceKey(arrival)];
    return record == null ? null : record;
}

/** 指定Arrivalの前駅発車状態を取得し、未作成なら初期化する。 */
function jrhGetOrCreatePreviousStationDepartureRecord(arrival, state, currentTimeMs) {
    let store = getPreviousStationDepartureStore(state);
    let key = getPreviousStationServiceKey(arrival);
    let record = store[key];
    if(record == null) {
        record = {
            departureTimeMs: null,
            trackedDepartureTimeMs: null,
            departureLocked: false,
            displayStartedAtMs: null,
            displayCompleted: false,
            source: null,
            lastSeenAtMs: currentTimeMs,
            lastHttpSeenAtMs: null
        };
        store[key] = record;
    }
    record.lastSeenAtMs = currentTimeMs;
    return record;
}

/** 前駅案内stateから長時間見えていない便を除去する。 */
function jrhCleanupPreviousStationDepartureStore(state, currentTimeMs) {
    let store = getPreviousStationDepartureStore(state);
    for(let key in store) {
        let record = store[key];
        if(record == null || currentTimeMs - record.lastSeenAtMs > jrhPreviousStationStateKeepMs) {
            delete store[key];
            if(state.jrhPreviousStationDebug != null) {
                delete state.jrhPreviousStationDebug[key];
            }
        }
    }
}

/** 前駅判定スクリプトが無い場合は案内だけを無効化するfail-safe。 */
function updatePreviousStationDepartureCache(arrivals, state, currentTimeMs) {
}

/** MTRのroute ID mapからArrivalのrouteを取得する。 */
function jrhGetRoute(arrival) {
    if(arrival == null) {
        return null;
    }
    try {
        let route = MTRClientData.getInstance().simplifiedRouteIdMap.get(arrival.routeId());
        if(route != null) {
            return route;
        }
    } catch(e) {
    }
    return arrival.route();
}

/** route・現在platformから導出できる情報を短時間共有する。 */
function jrhGetRoutePlatformMetadata(arrival, currentTimeMs) {
    if(arrival == null) {
        return null;
    }

    let now = currentTimeMs == null ? new Date().getTime() : Number(currentTimeMs);
    jrhCleanupCommonCaches(now);
    let routeId = String(arrival.routeId());
    let platformId = String(arrival.platformId());
    let key = "r" + routeId + ":p" + platformId;
    let cached = jrhRoutePlatformMetadataCache[key];
    if(cached != null && now < cached.expiresAtMs) {
        return cached;
    }

    let route = jrhGetRoute(arrival);
    if(route == null) {
        return null;
    }

    let platforms = route.getPlatforms();
    let currentIndex = route.getPlatformIndex(arrival.platformId());
    let previousPlatformId = null;
    if(currentIndex > 0) {
        let previousPlatform = platforms.get(currentIndex - 1);
        if(previousPlatform != null) {
            previousPlatformId = previousPlatform.getPlatformId();
        }
    }

    let followingStationNames = [];
    let startIndex = currentIndex < 0 ? 0 : currentIndex + 1;
    for(let i = startIndex; i < platforms.size(); i++) {
        let platform = platforms.get(i);
        if(platform != null) {
            followingStationNames.push(String(platform.getStationName()));
        }
    }

    cached = {
        previousPlatformId: previousPlatformId,
        followingStationNames: followingStationNames,
        expiresAtMs: now + JRH_ROUTE_METADATA_CACHE_TTL_MS
    };
    jrhRoutePlatformMetadataCache[key] = cached;
    return cached;
}

/** route上の駅名から行き先の多言語文字列を補完する。 */
function currentDestination(arrival, languageIndex) {
    let destinationValue = arrival.destination();
    if(destinationValue == null) {
        return "";
    }

    let destination = String(destinationValue).trim();
    // Preserve explicitly supplied translations, including custom destination text.
    if(destination.indexOf("|") >= 0) {
        return currentLanguage(destination, languageIndex);
    }
    let routeId = String(arrival.routeId());
    let cacheKey = "r" + routeId + ":d" + destination;
    let currentTimeMs = new Date().getTime();
    jrhCleanupCommonCaches(currentTimeMs);
    let cached = jrhDestinationMatchCache[cacheKey];
    if(cached != null && currentTimeMs < cached.expiresAtMs) {
        return currentLanguage(cached.value, languageIndex);
    }

    let destinationParts = destination.split("|");
    for(let i = 0; i < destinationParts.length; i++) {
        destinationParts[i] = destinationParts[i].trim().toLowerCase();
    }

    let matchedValue = destination;
    let route = jrhGetRoute(arrival);
    if(route != null) {
        let platforms = route.getPlatforms();
        search:
        for(let i = 0; i < platforms.size(); i++) {
            let stationName = String(platforms.get(i).getStationName());
            let parts = stationName.split("|");
            for(let j = 0; j < parts.length; j++) {
                let normalizedStationName = parts[j].trim().toLowerCase();
                for(let k = 0; k < destinationParts.length; k++) {
                    if(destinationParts[k] == normalizedStationName) {
                        matchedValue = stationName;
                        break search;
                    }
                }
            }
        }
    }

    jrhDestinationMatchCache[cacheKey] = {
        value: matchedValue,
        expiresAtMs: currentTimeMs + JRH_ROUTE_METADATA_CACHE_TTL_MS
    };
    return currentLanguage(matchedValue, languageIndex);
}

/** 系統番号がnullまたは空文字でないか判定する。 */
function jrhRouteNumberIsPresent(routeNumber) {
    return routeNumber != null && String(routeNumber).trim() != "";
}

/** ScriptInputの遅れ表示設定を判定する。 */
function jrhDelayDisplayEnabled() {
    return booleanOrDefault(SCRIPT_INPUT.delayDisplayEnabled, false);
}

/** 遅れ表示設定に応じた表示用発車時刻を返す。 */
function jrhDisplayDepartureTime(arrival) {
    let departureTime = Number(arrival.departureTime());
    if(jrhDelayDisplayEnabled()) {
        return departureTime;
    }

    let deviation = Number(arrival.deviation());
    if(!isFinite(deviation)) {
        deviation = 0;
    }
    return departureTime - deviation;
}

/** 2分以上遅れている列車では、設定が有効な場合だけ遅延時間を交互表示する。 */
function currentDestinationOrDelay(arrival, languageIndex, showDelay) {
    let deviation = Number(arrival.deviation());
    if(!jrhDelayDisplayEnabled() || !showDelay || deviation < 2 * 60 * 1000) {
        return currentDestination(arrival, languageIndex);
    }

    if(deviation >= 120 * 60 * 1000) {
        return currentLanguage("遅れ120分以上|120 minutes over", languageIndex);
    }

    let delayMinutes = Math.floor(deviation / 60000);
    return currentLanguage("遅れ約" + delayMinutes + "分|" + delayMinutes + " minutes behind", languageIndex);
}

/** 現在の表示フェーズで遅れ案内を表示しているか判定する。 */
function jrhIsDelayVisible(arrival, showDelay) {
    if(arrival == null || !jrhDelayDisplayEnabled() || !showDelay) {
        return false;
    }
    return Number(arrival.deviation()) >= 2 * 60 * 1000;
}

/** 文字数から一定速度に近いメッセージスクロール時間を算出する。 */
function getMessageMarqueeDuration(message) {
    let scrollDistanceInCharacters = MESSAGE_MARQUEE_VIEWPORT_CHARS + Array.from(message).length;
    let secondsPerCharacter = numberOrDefault(
        SCRIPT_INPUT.messageMarqueeSecondsPerCharacter,
        MESSAGE_MARQUEE_SECONDS_PER_CHARACTER);
    return scrollDistanceInCharacters * secondsPerCharacter;
}

/** hidden routeまたは終端列車を回送として扱う。 */
function jrhIsOutOfService(arrival) {
    // Use the current route list: MTR's ID map can retain routes hidden later.
    return arrival.terminating() || arrival.route() == null;
}

/** 表示に必要な上位件数だけを発車時刻順で取得する。 */
function getTopArrivalsByDepartureTime(pids, excludeOutOfService, limit) {
    let result = [];
    if(limit <= 0) {
        return result;
    }

    let source = pids.arrivals();
    for(let i = 0; ; i++) {
        let arrival = source.get(i);
        if(arrival == null) {
            break;
        }
        if(excludeOutOfService && jrhIsOutOfService(arrival)) {
            continue;
        }

        let departureTime = Number(arrival.departureTime());
        let insertAt = result.length;
        while(insertAt > 0 && Number(result[insertAt - 1].departureTime()) > departureTime) {
            insertAt--;
        }

        if(insertAt < limit) {
            result.splice(insertAt, 0, arrival);
            if(result.length > limit) {
                result.pop();
            }
        }
    }
    return result;
}

/** エポック時刻を時刻表示（時:分、時の0埋めなし）へ整形する。 */
function formatClock(epochMillis) {
    let date = new Date(epochMillis);
    return date.getHours() + ":" + pad2(date.getMinutes());
}

/** 数値を2桁のゼロ埋め文字列へ変換する。 */
function pad2(value) {
    return value < 10 ? "0" + value : value.toString();
}

/** 色指定文字列を数値化し、無効時は既定値を返す。 */
function parseColor(value, fallback) {
    if(value == null) {
        return fallback;
    }
    let text = value.toString().replace("#", "").replace("0x", "");
    let color = parseInt(text, 16);
    return isNaN(color) ? fallback : color;
}

/** 指定色の矩形をテクスチャとして描画する。 */
function rectangle(ctx, comment, x, y, width, height, color) {
    Texture.create(comment)
        .texture(WHITE_TEXTURE)
        .color(color)
        .pos(x, y)
        .size(width, height)
        .draw(ctx);
}

/** 数値を検証し、正の値でない場合はフォールバックを返す。 */
function numberOrDefault(value, fallback) {
    let number = Number(value);
    return isNaN(number) || number <= 0 ? fallback : number;
}

/** 指定位置・色・整列でテキストを描画する。 */
function drawText(ctx, comment, value, color, x, y, width, height, scale, align, fit) {
    let text = createPidsText(comment)
        .text(value == null ? "" : value.toString())
        .color(color)
        .pos(x, y)
        .size(width / scale, height)
        .scale(scale);

    if(align == "center") {
        text.centerAlign();
    } else if(align == "right") {
        text.rightAlign();
    } else {
        text.leftAlign();
    }

    if(fit == "stretch") {
        text.stretchXY();
    } else if(fit) {
        text.scaleXY();
    }

    text.draw(ctx);
}

/** 24bit RGB整数からjava.awt.Colorを生成する。 */
function jrhAwtColor(rgb) {
    let value = (Number(rgb) || 0) & 0xFFFFFF;
    return new java.awt.Color(value);
}

/** ヘッダー等の非LED表示用Java AWTフォントを取得する。 */
function jrhGetAwtFont(style, size, serif) {
    let fontSize = Math.max(8, Math.round(size));
    let family = serif ? "Serif" : "SansSerif";
    let key = family + ":" + style + ":" + fontSize;
    let font = jrhAwtFontCache[key];
    if(font == null) {
        font = new java.awt.Font(family, style, fontSize);
        jrhAwtFontCache[key] = font;
    }
    return font;
}

/** 同梱ドットフォントをJVM全体(GraphicsEnvironment)で1度だけ読み込み・登録して共有する。 */
function jrhLoadSharedDotFont(fontId, expectedFamily) {
    try {
        let existing = new java.awt.Font(expectedFamily, java.awt.Font.PLAIN, 1);
        if(String(existing.getFamily()) == expectedFamily) {
            return existing;
        }
    } catch(e) {
    }
    try {
        let loaded = Resources.readFont(Resources.id(fontId));
        if(loaded != null) {
            try {
                java.awt.GraphicsEnvironment.getLocalGraphicsEnvironment().registerFont(loaded);
            } catch(regErr) {
            }
        }
        return loaded;
    } catch(e) {
        return null;
    }
}

/** LED用ドットフォントのベースを1度だけ読み込む。 */
function jrhLoadDotFontBase(serif) {
    if(serif) {
        if(!jrhDotSerifFontLoaded) {
            jrhDotSerifFontLoaded = true;
            jrhDotSerifFontBase = jrhLoadSharedDotFont(
                JRH_DOT_SERIF_FONT_ID, JRH_DOT_SERIF_FONT_FAMILY);
        }
        return jrhDotSerifFontBase;
    }
    if(!jrhDotFontLoaded) {
        jrhDotFontLoaded = true;
        jrhDotFontBase = jrhLoadSharedDotFont(
            JRH_DOT_FONT_ID, JRH_DOT_FONT_FAMILY);
    }
    return jrhDotFontBase;
}

/** LED表示用のドットフォントを取得する。serif=trueでKHドット日比谷24、falseでJFドットAyuゴシック20(太め)を返す。 */
function jrhGetDotFont(size, serif) {
    let fontSize = Math.max(8, Math.round(size));
    let key = (serif ? "S:" : "G:") + fontSize;
    let font = jrhDotFontCache[key];
    if(font == null) {
        let base = jrhLoadDotFontBase(serif);
        if(base != null) {
            let style = serif ? java.awt.Font.PLAIN : java.awt.Font.BOLD;
            font = base.deriveFont(style, fontSize);
        } else {
            font = jrhGetAwtFont(java.awt.Font.BOLD, fontSize, serif);
        }
        jrhDotFontCache[key] = font;
    }
    return font;
}

/** 記号・未収録漢字フォールバック用フォント一覧を取得する。 */
function jrhGetSymbolFonts(size, serif) {
    let fontSize = Math.max(8, Math.round(size));
    let key = (serif ? "S:" : "G:") + fontSize;
    let list = jrhSymbolFontsCache[key];
    if(list == null) {
        let family = serif ? "Serif" : "SansSerif";
        list = [
            new java.awt.Font(family, java.awt.Font.PLAIN, fontSize),
            new java.awt.Font("Segoe UI Symbol", 0, fontSize),
            new java.awt.Font("Segoe UI Emoji", 0, fontSize)
        ];
        jrhSymbolFontsCache[key] = list;
    }
    return list;
}

/** 指定フォントがコードポイントの可視グリフを持つか判定する（空グリフも除外）。 */
function jrhFontHasVisibleGlyph(font, cp, frc) {
    if(java.lang.Character.isWhitespace(cp)) {
        return true;
    }
    if(!font.canDisplay(cp)) {
        return false;
    }
    let key = font.getName() + ":" + font.getStyle() + ":" + cp;
    let cached = jrhGlyphPresenceCache[key];
    if(cached != null) {
        return cached;
    }
    let str = new java.lang.String(java.lang.Character.toChars(cp));
    let bounds = font.createGlyphVector(frc, str).getVisualBounds();
    let visible = bounds.getWidth() > 0 && bounds.getHeight() > 0;
    jrhGlyphPresenceCache[key] = visible;
    return visible;
}

/** 未収録文字・空グリフをフォールバックフォントへ割り当てたAttributedCharacterIteratorを作る。 */
function jrhCreateAttributedText(text, primaryFont, frc) {
    let styled = new java.text.AttributedString(text);
    let fontKey = java.awt.font.TextAttribute.FONT;
    let familyLower = String(primaryFont.getFamily()).toLowerCase();
    let isSerif = (familyLower.indexOf("serif") >= 0 && familyLower.indexOf("sans") < 0) ||
        familyLower.indexOf("hibiya") >= 0 || familyLower.indexOf("kagurazaka") >= 0;
    let symbolFonts = jrhGetSymbolFonts(primaryFont.getSize(), isSerif);
    styled.addAttribute(fontKey, primaryFont);
    for(let i = 0; i < text.length;) {
        let cp = java.lang.Character.codePointAt(text, i);
        let end = i + java.lang.Character.charCount(cp);
        if(!jrhFontHasVisibleGlyph(primaryFont, cp, frc)) {
            for(let j = 0; j < symbolFonts.length; j++) {
                if(jrhFontHasVisibleGlyph(symbolFonts[j], cp, frc)) {
                    styled.addAttribute(fontKey, symbolFonts[j], i, end);
                    break;
                }
            }
        }
        i = end;
    }
    return styled.getIterator();
}

/** 描画用の表示文字列から異体字セレクタを取り除く。 */
function jrhSanitizeCanvasText(value) {
    if(value == null) {
        return "";
    }
    return String(value).replace(/[\uFE0E\uFE0F]/g, "");
}

/** PIDS寸法と目標高さから、4の倍数に揃えたGraphicsTextureサイズを算出する。 */
function jrhComputeCanvasSize(pidsWidth, pidsHeight, targetHeight) {
    let safeW = Math.max(1, Number(pidsWidth) || 160);
    let safeH = Math.max(1, Number(pidsHeight) || 48);
    let scale = targetHeight / safeH;
    let rawW = safeW * scale;
    let rawH = safeH * scale;
    if(rawW > JRH_CANVAS_MAX_DIMENSION) {
        let clamp = JRH_CANVAS_MAX_DIMENSION / rawW;
        rawW *= clamp;
        rawH *= clamp;
    }
    if(rawH > JRH_CANVAS_MAX_DIMENSION) {
        let clamp = JRH_CANVAS_MAX_DIMENSION / rawH;
        rawW *= clamp;
        rawH *= clamp;
    }
    let width = Math.max(64, Math.round(rawW / JRH_LED_GRID_PITCH) * JRH_LED_GRID_PITCH);
    let height = Math.max(32, Math.round(rawH / JRH_LED_GRID_PITCH) * JRH_LED_GRID_PITCH);
    return {width: width, height: height};
}

/** stateに紐づくGraphicsTextureを必要な解像度で取得・再作成する。 */
function jrhEnsureCanvas(state, width, height) {
    if(state.jrhCanvas != null &&
        state.jrhCanvas.width == width &&
        state.jrhCanvas.height == height) {
        return state.jrhCanvas;
    }
    jrhDisposeCanvas(state);
    state.jrhCanvas = new GraphicsTexture(width, height);
    state.jrhCanvasKey = null;
    state.jrhCanvasStaticKey = null;
    return state.jrhCanvas;
}

/** stateに紐づくGraphicsTextureを解放する。 */
function jrhDisposeCanvas(state) {
    if(state == null || state.jrhCanvas == null) {
        return;
    }
    try {
        state.jrhCanvas.close();
    } catch(e) {
    }
    state.jrhCanvas = null;
    state.jrhCanvasKey = null;
    state.jrhCanvasStaticKey = null;
}

/** GraphicsTextureの筐体・ヘッダーをEXTERIOR+naturalLight(通常環境光・非発光)で描画し、LED行領域のみrenderType("LIGHT")で発光させる。 */
function jrhDrawCanvas(ctx, comment, canvas, width, height, ledRects) {
    Texture.create(comment)
        .texture(canvas.identifier)
        .pos(0, 0)
        .size(width, height)
        .renderType("EXTERIOR")
        .naturalLight()
        .zOrder(JRH_CANVAS_Z_ORDER)
        .draw(ctx);
    if(ledRects == null || canvas.width <= 0 || canvas.height <= 0) {
        return;
    }
    for(let i = 0; i < ledRects.length; i++) {
        let r = ledRects[i];
        let u1 = r.x / canvas.width;
        let v1 = r.y / canvas.height;
        let u2 = (r.x + r.w) / canvas.width;
        let v2 = (r.y + r.h) / canvas.height;
        Texture.create(comment + " LED " + i)
            .texture(canvas.identifier)
            .uv(u1, v1, u2, v2)
            .pos(u1 * width, v1 * height)
            .size((u2 - u1) * width, (v2 - v1) * height)
            .renderType("LIGHT")
            .zOrder(JRH_CANVAS_LED_Z_ORDER)
            .draw(ctx);
    }
}

/** Graphics2Dにテキストアンチエイリアス等の描画品質を設定する。 */
function jrhConfigureGraphics(g) {
    g.setRenderingHint(
        java.awt.RenderingHints.KEY_TEXT_ANTIALIASING,
        java.awt.RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
    g.setRenderingHint(
        java.awt.RenderingHints.KEY_ANTIALIASING,
        java.awt.RenderingHints.VALUE_ANTIALIAS_ON);
}

/** 白文字が視認できるよう、路線色LED背景の輝度を上限145以下に抑える。 */
function jrhAdjustRouteLedColor(color) {
    let r = (color >> 16) & 255;
    let green = (color >> 8) & 255;
    let b = color & 255;
    let brightness = 0.299 * r + 0.587 * green + 0.114 * b;
    let factor = brightness > JRH_LED_ROUTE_MAX_BRIGHTNESS
        ? JRH_LED_ROUTE_MAX_BRIGHTNESS / brightness
        : 1;
    return (Math.round(r * factor) << 16) |
        (Math.round(green * factor) << 8) |
        Math.round(b * factor);
}

/** LED表示領域用の80%輝度＋24×24ソフトエッジ格子オーバーレイ画像をキャッシュ取得する。 */
function jrhGetLedEffectOverlay(iw, ih, rows) {
    let key = iw + "x" + ih + ":" + rows;
    let cached = jrhLedOverlayCache[key];
    if(cached != null) {
        return cached;
    }
    if(jrhLedOverlayCacheCount >= 24) {
        for(let k in jrhLedOverlayCache) {
            delete jrhLedOverlayCache[k];
        }
        jrhLedOverlayCacheCount = 0;
    }

    let img = new java.awt.image.BufferedImage(
        iw, ih, java.awt.image.BufferedImage.TYPE_INT_ARGB);
    let og = img.createGraphics();
    try {
        // 全体の輝度を約80%に抑える。
        og.setColor(new java.awt.Color(JRH_LED_BRIGHTNESS_OVERLAY_ALPHA << 24, true));
        og.fillRect(0, 0, iw, ih);

        // 1行あたり縦dotRows(既定24)ドットとなる正方形ピッチでマイルドな格子を描画する。
        let pitch = Math.max(2.5, ih / rows);
        let coreWidth = pitch >= 5.0 ? 2 : 1;
        let useEdge = pitch >= 5.0;
        let coreColor = new java.awt.Color(JRH_LED_GRID_CORE_ALPHA << 24, true);
        let edgeColor = new java.awt.Color(JRH_LED_GRID_EDGE_ALPHA << 24, true);

        let cols = Math.floor(iw / pitch);
        for(let c = 1; c <= cols; c++) {
            let gx = Math.round(c * pitch) - coreWidth;
            if(gx >= iw) {
                break;
            }
            if(useEdge) {
                og.setColor(edgeColor);
                if(gx - 1 >= 0) {
                    og.fillRect(gx - 1, 0, 1, ih);
                }
                if(gx + coreWidth < iw) {
                    og.fillRect(gx + coreWidth, 0, 1, ih);
                }
            }
            og.setColor(coreColor);
            let drawX = Math.max(0, gx);
            let drawW = Math.min(coreWidth, iw - drawX);
            if(drawW > 0) {
                og.fillRect(drawX, 0, drawW, ih);
            }
        }

        for(let r = 1; r <= rows; r++) {
            let gy = Math.round(r * pitch) - coreWidth;
            if(gy >= ih) {
                break;
            }
            if(useEdge) {
                og.setColor(edgeColor);
                if(gy - 1 >= 0) {
                    og.fillRect(0, gy - 1, iw, 1);
                }
                if(gy + coreWidth < ih) {
                    og.fillRect(0, gy + coreWidth, iw, 1);
                }
            }
            og.setColor(coreColor);
            let drawY = Math.max(0, gy);
            let drawH = Math.min(coreWidth, ih - drawY);
            if(drawH > 0) {
                og.fillRect(0, drawY, iw, drawH);
            }
        }
    } finally {
        og.dispose();
    }

    jrhLedOverlayCache[key] = img;
    jrhLedOverlayCacheCount++;
    return img;
}

/** LED表示領域へ80%輝度調整と24×24相当のソフトエッジドットマトリクス格子を重ねる。 */
function jrhApplyLedEffects(g, x, y, width, height, dotRows) {
    let ix = Math.round(x);
    let iy = Math.round(y);
    let iw = Math.round(width);
    let ih = Math.round(height);
    if(iw <= 0 || ih <= 0) {
        return;
    }
    let rows = dotRows != null && dotRows > 0 ? dotRows : JRH_LED_MATRIX_ROWS;
    let overlay = jrhGetLedEffectOverlay(iw, ih, rows);
    g.drawImage(overlay, ix, iy, null);
}

/** Graphics2D上に指定フォント・整列・横圧縮でテキストを描画する。 */
function jrhDrawCanvasText(g, value, color, x, y, width, height, font, align, fit) {
    let text = jrhSanitizeCanvasText(value);
    if(text == "" || width <= 0 || height <= 0) {
        return;
    }
    let transform = g.getTransform();
    let oldClip = g.getClip();
    g.setColor(jrhAwtColor(color));
    g.setFont(font);
    let fm = g.getFontMetrics(font);
    let frc = g.getFontRenderContext();
    let layout = new java.awt.font.TextLayout(
        jrhCreateAttributedText(text, font, frc), frc);
    let advance = layout.getAdvance();
    if(advance <= 0) {
        return;
    }

    let scaleX = (fit && advance > width) ? (width / advance) : 1;
    let baselineOffset = (fm.getAscent() - fm.getDescent()) / 2;
    let centerY = y + height / 2;

    if(align == "center") {
        g.translate(x + width / 2, centerY);
        g.scale(scaleX, 1);
        layout.draw(g, -advance / 2, baselineOffset);
    } else if(align == "right") {
        g.translate(x + width, centerY);
        g.scale(scaleX, 1);
        layout.draw(g, -advance, baselineOffset);
    } else {
        g.translate(x, centerY);
        g.scale(scaleX, 1);
        layout.draw(g, 0, baselineOffset);
    }

    g.setTransform(transform);
    g.setClip(oldClip);
}

/** 24bit RGB整数とアルファ(0..255)からjava.awt.Colorを生成する。 */
function jrhAwtColorAlpha(rgb, alpha) {
    let value = (Number(rgb) || 0) & 0xFFFFFF;
    let a = Math.max(0, Math.min(255, Math.round(alpha)));
    return new java.awt.Color((a << 24) | value, true);
}

/** 日本語2文字（漢字・かな）の種別・行先を均等割り付け風に字間拡張する。 */
function jrhSpaceJapaneseTwoChar(value) {
    let text = jrhSanitizeCanvasText(value).trim();
    if(/^[\u3040-\u30FF\u4E00-\u9FFF]{2}$/.test(text)) {
        return text.charAt(0) + "\u3000" + text.charAt(1);
    }
    return text;
}

/** 文字列が英数字主体（英語表示フェーズ等）か判定する。 */
function jrhIsLatinText(value) {
    let text = jrhSanitizeCanvasText(value).trim();
    return text != "" && /^[A-Za-z0-9\s\-\.\&\:\/]+$/.test(text);
}

/** フォントがネイティブ24ドットフォント（KHドット日比谷24等）か判定する。 */
function jrhIsNativeDotFont(font) {
    let familyLower = String(font.getFamily()).toLowerCase();
    return familyLower.indexOf("hibiya") >= 0 || familyLower.indexOf("dot") >= 0;
}

/** フォントがセリフ系かどうか判定する。 */
function jrhIsSerifFont(font) {
    let familyLower = String(font.getFamily()).toLowerCase();
    return (familyLower.indexOf("serif") >= 0 && familyLower.indexOf("sans") < 0) ||
        familyLower.indexOf("hibiya") >= 0;
}

/** 低解像度テキスト画像のアルファをLEDドット階調へ量子化する。 */
function jrhQuantizeLedTextImage(img, rgbColor, serif) {
    let w = img.getWidth();
    let h = img.getHeight();
    let pixels = img.getRGB(0, 0, w, h, null, 0, w);
    let rgb = (Number(rgbColor) || 0) & 0xFFFFFF;
    let cutoff = serif ? JRH_LED_QUANT_CUTOFF_SERIF : JRH_LED_QUANT_CUTOFF_SANS;
    let mid = serif ? JRH_LED_QUANT_MID_SERIF : JRH_LED_QUANT_MID_SANS;
    let midAlpha = serif ? JRH_LED_QUANT_MID_ALPHA_SERIF : JRH_LED_QUANT_MID_ALPHA_SANS;
    let midPixel = (midAlpha << 24) | rgb;
    let fullPixel = (255 << 24) | rgb;
    for(let i = 0; i < pixels.length; i++) {
        let a = (pixels[i] >>> 24) & 255;
        if(a < cutoff) {
            pixels[i] = 0;
        } else if(a < mid) {
            pixels[i] = midPixel;
        } else {
            pixels[i] = fullPixel;
        }
    }
    img.setRGB(0, 0, w, h, pixels, 0, w);
}

/** 24×24 LEDドット文字を描画する（ネイティブドットフォントはグロー付き高精細、アウトラインフォントは24ドット量子化）。 */
function jrhDrawLedText(g, value, color, x, y, width, height, font, align, fit, dotRows) {
    let text = jrhSanitizeCanvasText(value);
    if(text == "" || width <= 0 || height <= 0) {
        return;
    }
    if(jrhIsNativeDotFont(font)) {
        let transform = g.getTransform();
        let oldClip = g.getClip();
        g.setFont(font);
        let fm = g.getFontMetrics(font);
        let frc = g.getFontRenderContext();
        let layout = new java.awt.font.TextLayout(
            jrhCreateAttributedText(text, font, frc), frc);
        let advance = layout.getAdvance();
        if(advance > 0) {
            let scaleX = (fit && advance > width) ? (width / advance) : 1;
            let baselineOffset = (fm.getAscent() - fm.getDescent()) / 2;
            let centerY = y + height / 2;
            let drawOffsetX = 0;
            if(align == "center") {
                g.translate(x + width / 2, centerY);
                drawOffsetX = -advance / 2;
            } else if(align == "right") {
                g.translate(x + width, centerY);
                drawOffsetX = -advance;
            } else {
                g.translate(x, centerY);
            }
            g.scale(scaleX, 1);
            let glowColor = jrhAwtColorAlpha(color, COLOR_LED_GLOW_ALPHA);
            let glowOffset = Math.max(1.0, font.getSize() * 0.018);
            g.setColor(glowColor);
            layout.draw(g, drawOffsetX - glowOffset, baselineOffset);
            layout.draw(g, drawOffsetX + glowOffset, baselineOffset);
            layout.draw(g, drawOffsetX, baselineOffset - glowOffset);
            layout.draw(g, drawOffsetX, baselineOffset + glowOffset);
            g.setColor(jrhAwtColor(color));
            layout.draw(g, drawOffsetX, baselineOffset);
        }
        g.setTransform(transform);
        g.setClip(oldClip);
        return;
    }

    let rows = dotRows != null && dotRows > 0 ? dotRows : JRH_LED_MATRIX_ROWS;
    let pitch = Math.max(3.0, height / rows);
    let smallW = Math.max(1, Math.round(width / pitch));
    let smallH = rows;
    let smallSize = Math.max(6.0, font.getSize() / pitch);
    let smallFont = font.deriveFont(smallSize);

    let smallImg = new java.awt.image.BufferedImage(
        smallW, smallH, java.awt.image.BufferedImage.TYPE_INT_ARGB);
    let sg = smallImg.createGraphics();
    try {
        sg.setRenderingHint(
            java.awt.RenderingHints.KEY_TEXT_ANTIALIASING,
            java.awt.RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        sg.setRenderingHint(
            java.awt.RenderingHints.KEY_FRACTIONALMETRICS,
            java.awt.RenderingHints.VALUE_FRACTIONALMETRICS_ON);
        sg.setFont(smallFont);
        sg.setColor(jrhAwtColor(color));
        let fm = sg.getFontMetrics(smallFont);
        let frc = sg.getFontRenderContext();
        let layout = new java.awt.font.TextLayout(
            jrhCreateAttributedText(text, smallFont, frc), frc);
        let advance = layout.getAdvance();
        if(advance <= 0) {
            return;
        }
        let scaleX = (fit && advance > smallW) ? (smallW / advance) : 1;
        let baselineOffset = (fm.getAscent() - fm.getDescent()) / 2;
        let centerY = smallH / 2.0;

        if(align == "center") {
            sg.translate(smallW / 2.0, centerY);
            sg.scale(scaleX, 1);
            layout.draw(sg, -advance / 2, baselineOffset);
        } else if(align == "right") {
            sg.translate(smallW, centerY);
            sg.scale(scaleX, 1);
            layout.draw(sg, -advance, baselineOffset);
        } else {
            sg.translate(0, centerY);
            sg.scale(scaleX, 1);
            layout.draw(sg, 0, baselineOffset);
        }
    } finally {
        sg.dispose();
    }

    jrhQuantizeLedTextImage(smallImg, color, jrhIsSerifFont(font));

    let oldInterp = g.getRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION);
    g.setRenderingHint(
        java.awt.RenderingHints.KEY_INTERPOLATION,
        java.awt.RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR);
    g.drawImage(smallImg, Math.round(x), Math.round(y), Math.round(width), Math.round(height), null);
    if(oldInterp != null) {
        g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION, oldInterp);
    }
}

/** LEDパネルの立体的な窪み（インセットベゼル）を描画する。 */
function jrhDrawLedPanelInset(g, x, y, width, height, thickness) {
    let ix = Math.round(x);
    let iy = Math.round(y);
    let iw = Math.round(width);
    let ih = Math.round(height);
    let t = Math.max(1, Math.round(thickness || 2));
    if(iw <= t * 2 || ih <= t * 2) {
        return;
    }
    // 上・左は筐体の影で暗く、下・右はわずかに明るいエッジ。
    g.setColor(new java.awt.Color(150 << 24, true));
    g.fillRect(ix, iy, iw, t);
    g.fillRect(ix, iy, t, ih);
    g.setColor(new java.awt.Color((36 << 24) | 0xFFFFFF, true));
    g.fillRect(ix, iy + ih - Math.max(1, Math.floor(t / 2)), iw, Math.max(1, Math.floor(t / 2)));
    g.fillRect(ix + iw - Math.max(1, Math.floor(t / 2)), iy, Math.max(1, Math.floor(t / 2)), ih);
}

/** ねずみ色筐体の白ヘッダーバー右端に縦書き「のりば」欄を描画する。 */
function jrhDrawHeaderNoribaBox(g, x, y, width, height, serif) {
    let ix = Math.round(x);
    let iy = Math.round(y);
    let ih = Math.round(height);
    let sepW = Math.max(1, Math.round(height * 0.025));
    g.setColor(jrhAwtColor(0x3A3A3A));
    g.fillRect(ix, iy + Math.round(ih * 0.08), sepW, Math.round(ih * 0.84));

    let chars = ["の", "り", "ば"];
    let charH = (height * 0.86) / 3.0;
    let charFont = jrhGetAwtFont(java.awt.Font.BOLD, charH * 0.92, serif);
    let startY = y + height * 0.07;
    for(let i = 0; i < chars.length; i++) {
        jrhDrawCanvasText(g, chars[i], COLOR_BLACK,
            x + sepW, startY + i * charH, width - sepW, charH, charFont, "center", true);
    }
}

/** マーキー表示の進行度（0..1）を算出する。 */
function jrhComputeMarqueeProgress(message, currentTimeMs, marqueeProgress) {
    let durationMs = Math.max(1000, getMessageMarqueeDuration(message) * 1000);
    let progress = marqueeProgress != null
        ? marqueeProgress
        : ((currentTimeMs % durationMs) / durationMs);
    if(progress < 0) {
        progress = 0;
    } else if(progress > 1) {
        progress = 1;
    }
    return progress;
}

/** マーキー表示のキャッシュキー用フレームステップを算出する。 */
function jrhComputeMarqueeCacheTick(message, currentTimeMs, marqueeProgress) {
    let progress = jrhComputeMarqueeProgress(message, currentTimeMs, marqueeProgress);
    let durationSec = Math.max(1, getMessageMarqueeDuration(message));
    // 約30Hz相当の離散値で滑らかさと転送負荷のバランスを取る。
    return Math.floor(progress * durationSec * 30);
}

/** マーキー文字列を24ドット量子化＋拡大で事前レンダリングした画像をキャッシュ取得する。 */
function jrhGetMarqueeTextImage(text, color, ih, font, frc) {
    let key = text + "\u0001" + color + "\u0001" + ih + "\u0001" + font.getName() + ":" + font.getStyle() + ":" + font.getSize();
    let cached = jrhMarqueeImageCache[key];
    if(cached != null) {
        return cached;
    }
    if(jrhMarqueeImageCacheCount >= 32) {
        for(let k in jrhMarqueeImageCache) {
            delete jrhMarqueeImageCache[k];
        }
        jrhMarqueeImageCacheCount = 0;
    }

    if(jrhIsNativeDotFont(font)) {
        let layout = new java.awt.font.TextLayout(
            jrhCreateAttributedText(text, font, frc), frc);
        let advance = layout.getAdvance();
        if(advance <= 0) {
            return null;
        }
        let glowOffset = Math.max(1.0, font.getSize() * 0.018);
        let pad = Math.ceil(glowOffset) + 2;
        let imgW = Math.min(16384, Math.max(1, Math.ceil(advance) + pad * 2));
        let img = new java.awt.image.BufferedImage(
            imgW, ih, java.awt.image.BufferedImage.TYPE_INT_ARGB);
        let tg = img.createGraphics();
        try {
            jrhConfigureGraphics(tg);
            tg.setFont(font);
            let fm = tg.getFontMetrics(font);
            let baselineY = ih / 2 + (fm.getAscent() - fm.getDescent()) / 2;
            tg.setColor(jrhAwtColorAlpha(color, COLOR_LED_GLOW_ALPHA));
            layout.draw(tg, pad - glowOffset, baselineY);
            layout.draw(tg, pad + glowOffset, baselineY);
            layout.draw(tg, pad, baselineY - glowOffset);
            layout.draw(tg, pad, baselineY + glowOffset);
            tg.setColor(jrhAwtColor(color));
            layout.draw(tg, pad, baselineY);
        } finally {
            tg.dispose();
        }
        let entry = {image: img, advance: advance, pad: pad};
        jrhMarqueeImageCache[key] = entry;
        jrhMarqueeImageCacheCount++;
        return entry;
    }

    let pitch = Math.max(3.0, ih / JRH_LED_MATRIX_ROWS);
    let smallH = JRH_LED_MATRIX_ROWS;
    let smallSize = Math.max(6.0, font.getSize() / pitch);
    let smallFont = font.deriveFont(smallSize);

    let probe = new java.awt.image.BufferedImage(1, 1, java.awt.image.BufferedImage.TYPE_INT_ARGB);
    let pg = probe.createGraphics();
    let smallAdvance = 0;
    let layout = null;
    try {
        pg.setRenderingHint(
            java.awt.RenderingHints.KEY_TEXT_ANTIALIASING,
            java.awt.RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        pg.setRenderingHint(
            java.awt.RenderingHints.KEY_FRACTIONALMETRICS,
            java.awt.RenderingHints.VALUE_FRACTIONALMETRICS_ON);
        let pfrc = pg.getFontRenderContext();
        layout = new java.awt.font.TextLayout(
            jrhCreateAttributedText(text, smallFont, pfrc), pfrc);
        smallAdvance = layout.getAdvance();
    } finally {
        pg.dispose();
    }
    if(smallAdvance <= 0 || layout == null) {
        return null;
    }

    let smallPad = 2;
    let smallW = Math.min(4096, Math.max(1, Math.ceil(smallAdvance) + smallPad * 2));
    let smallImg = new java.awt.image.BufferedImage(
        smallW, smallH, java.awt.image.BufferedImage.TYPE_INT_ARGB);
    let sg = smallImg.createGraphics();
    try {
        sg.setRenderingHint(
            java.awt.RenderingHints.KEY_TEXT_ANTIALIASING,
            java.awt.RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        sg.setRenderingHint(
            java.awt.RenderingHints.KEY_FRACTIONALMETRICS,
            java.awt.RenderingHints.VALUE_FRACTIONALMETRICS_ON);
        sg.setFont(smallFont);
        let fm = sg.getFontMetrics(smallFont);
        let baselineY = smallH / 2.0 + (fm.getAscent() - fm.getDescent()) / 2.0;
        sg.setColor(jrhAwtColor(color));
        layout.draw(sg, smallPad, baselineY);
    } finally {
        sg.dispose();
    }

    jrhQuantizeLedTextImage(smallImg, color, jrhIsSerifFont(font));

    let scaledW = Math.min(16384, Math.max(1, Math.round(smallW * pitch)));
    let img = new java.awt.image.BufferedImage(
        scaledW, ih, java.awt.image.BufferedImage.TYPE_INT_ARGB);
    let tg = img.createGraphics();
    try {
        tg.setRenderingHint(
            java.awt.RenderingHints.KEY_INTERPOLATION,
            java.awt.RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR);
        tg.drawImage(smallImg, 0, 0, scaledW, ih, null);
    } finally {
        tg.dispose();
    }

    let entry = {image: img, advance: smallAdvance * pitch, pad: Math.round(smallPad * pitch)};
    jrhMarqueeImageCache[key] = entry;
    jrhMarqueeImageCacheCount++;
    return entry;
}

/** Graphics2D上に事前レンダリング画像で滑らかに横スクロールするマーキーテキストを描画する。 */
function jrhDrawCanvasMarqueeText(g, value, color, x, y, width, height, font, progress) {
    let text = jrhSanitizeCanvasText(value);
    if(text == "" || width <= 0 || height <= 0) {
        return;
    }
    let ix = Math.round(x);
    let iy = Math.round(y);
    let iw = Math.round(width);
    let ih = Math.round(height);
    let entry = jrhGetMarqueeTextImage(text, color, ih, font, g.getFontRenderContext());
    if(entry == null) {
        return;
    }
    let oldClip = g.getClip();
    g.setClip(ix, iy, iw, ih);
    let offset = Math.round(width - progress * (width + entry.advance));
    g.drawImage(entry.image, ix + offset - entry.pad, iy, null);
    g.setClip(oldClip);
}

/** stateのGraphicsTextureへ部分アップロードを行う（範囲をキャンバス内に収める）。 */
function jrhUploadCanvasRegion(canvas, x, y, width, height) {
    let ix = Math.max(0, Math.min(canvas.width, Math.round(x)));
    let iy = Math.max(0, Math.min(canvas.height, Math.round(y)));
    let iw = Math.min(canvas.width - ix, Math.round(width));
    let ih = Math.min(canvas.height - iy, Math.round(height));
    if(iw > 0 && ih > 0) {
        canvas.upload(ix, iy, iw, ih);
    }
}

/** 角丸風の矩形をGraphics2D上に描画する。 */
function jrhFillRoundedRect(g, x, y, width, height, radius, color) {
    let r = Math.min(radius, width / 2, height / 2);
    g.setColor(jrhAwtColor(color));
    if(r <= 0.5) {
        g.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
        return;
    }
    let arc = Math.round(r * 2);
    g.fillRoundRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height), arc, arc);
}

/** 矩形の枠線（4辺）をGraphics2D上に描画する。 */
function jrhDrawRectBorder(g, x, y, width, height, thickness, color) {
    let t = Math.max(1, Math.round(thickness));
    let ix = Math.round(x);
    let iy = Math.round(y);
    let iw = Math.round(width);
    let ih = Math.round(height);
    g.setColor(jrhAwtColor(color));
    g.fillRect(ix, iy, iw, t);
    g.fillRect(ix, iy + ih - t, iw, t);
    g.fillRect(ix, iy, t, ih);
    g.fillRect(ix + iw - t, iy, t, ih);
}
