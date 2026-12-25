package tw.alm.lifemanager;
import java.util.*;
/** Pure Java scheduling policy; independently unit-testable without mobile SDK. */
public final class AlarmWindow {
 public static final long GRACE=120000L, DAY=86400000L;
 public static final class Entry {private final String id,title;private final long at; public Entry(String id,String title,long at){this.id=id;this.title=title;this.at=at;} public String id(){return id;} public String title(){return title;} public long at(){return at;}}
 public static List<Entry> eligible(List<Entry> rows, Set<String> fired,long now){
  return rows.stream().filter(e->e.at()>=now-GRACE&&!fired.contains(e.id())).sorted(Comparator.comparingLong(Entry::at).thenComparing(Entry::id)).collect(java.util.stream.Collectors.toList());
 }
 public static List<Entry> due(List<Entry> rows,Set<String> fired,long now){
  return eligible(rows,fired,now).stream().filter(e->e.at()<=now).collect(java.util.stream.Collectors.toList());
 }
 public static long next(List<Entry> rows,Set<String> fired,long now){
  var e=eligible(rows,fired,now);return e.isEmpty()?0:Math.max(now+300,e.get(0).at());
 }
}
