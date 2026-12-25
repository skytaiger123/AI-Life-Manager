package tw.alm.alarmhandoff;

import java.time.*;

/** Pure Java guard: only dispatch if the exact instant is the next unambiguous clock time. */
public final class ClockGuard {
    private ClockGuard() {}
    public static LocalTime validate(Instant target, Instant now, ZoneId zone) {
        if (!target.isAfter(now) || target.getEpochSecond() % 60 != 0 || target.getNano() != 0)
            throw new IllegalArgumentException("時間已過期，或不是整分鐘。");
        ZonedDateTime wanted = target.atZone(zone);
        LocalDateTime current = now.atZone(zone).toLocalDateTime();
        LocalDateTime candidate = current.toLocalDate().atTime(wanted.toLocalTime());
        if (!candidate.isAfter(current)) candidate = candidate.plusDays(1);
        var offsets = zone.getRules().getValidOffsets(candidate);
        if (offsets.size() != 1 || !candidate.toInstant(offsets.get(0)).equals(target))
            throw new IllegalArgumentException("不是下一次相同時刻，或有夏令時間歧義。請使用支援日期的提醒工具。");
        return wanted.toLocalTime();
    }
}
