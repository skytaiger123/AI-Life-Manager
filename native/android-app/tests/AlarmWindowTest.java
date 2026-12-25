package tw.alm.lifemanager;
import java.util.*;
public final class AlarmWindowTest {
 public static void main(String[] args){
  long n=1000000;var a=new AlarmWindow.Entry("a","甲",n+60000);var b=new AlarmWindow.Entry("b","乙",n+30000);var old=new AlarmWindow.Entry("old","舊",n-120001);var same=new AlarmWindow.Entry("same","到期",n);
  var list=Arrays.asList(a,b,old,same);
  if(AlarmWindow.eligible(list,Set.of(),n).size()!=3)throw new AssertionError("grace");
  if(AlarmWindow.next(list,Set.of("same"),n)!=n+30000)throw new AssertionError("sort");
  if(AlarmWindow.due(list,Set.of(),n).size()!=1)throw new AssertionError("due");
  if(AlarmWindow.due(list,Set.of("same"),n).size()!=0)throw new AssertionError("dedup");
  if(AlarmWindow.next(Collections.emptyList(),Set.of(),n)!=0)throw new AssertionError("cancel");
  if(AlarmWindow.next(list,Set.of(),n)!=n+300)throw new AssertionError("dispatch overdue grace");
  System.out.println("AlarmWindow 6/6");
 }
}
