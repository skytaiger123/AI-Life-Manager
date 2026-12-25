package tw.alm.alarmhandoff;
import java.time.*;
public class ClockGuardTest {
 static void ok(String now,String target,String zone,String clock){
  if(!ClockGuard.validate(Instant.parse(target),Instant.parse(now),ZoneId.of(zone)).toString().equals(clock))throw new AssertionError(clock);
 }
 static void reject(String now,String target,String zone){
  try{ClockGuard.validate(Instant.parse(target),Instant.parse(now),ZoneId.of(zone));throw new AssertionError("should reject "+target);}catch(IllegalArgumentException expected){}
 }
 public static void main(String[] args){
  ok("2026-12-25T00:01:00Z","2026-12-25T01:00:00Z","Asia/Taipei","09:00");
  ok("2026-12-25T02:00:00Z","2026-12-26T01:00:00Z","Asia/Taipei","09:00");
  reject("2026-12-25T00:00:00Z","2026-12-26T01:00:00Z","Asia/Taipei");
  reject("2026-12-25T00:01:00Z","2026-12-25T00:01:00Z","Asia/Taipei");
  reject("2026-11-01T04:00:00Z","2026-11-01T05:30:00Z","America/New_York");
  reject("2026-12-25T00:00:00Z","2026-12-25T01:00:01Z","Asia/Taipei");
  System.out.println("ClockGuard 6/6");
 }
}
