import java.util.*;
public class Ospedale { int med; static class P{int tipo,num,id,sorp; long t0=System.nanoTime(); P(int t,int n,int i){tipo=t;num=n;id=i;}} final List<P> q=new ArrayList<>();
 public Ospedale(int m){med=m;}
 int liv(P p){ return Math.max(0,p.tipo-(int)((System.nanoTime()-p.t0)/2_000_000_000L)); }
 P pross(){ P b=null; for(P p:q){ boolean testa=true; for(P x:q) if(x!=p&&x.tipo==p.tipo&&(p.tipo==1?x.num<p.num:q.indexOf(x)<q.indexOf(p))) testa=false; if(testa&&(b==null||liv(p)<liv(b)||(liv(p)==liv(b)&&q.indexOf(p)<q.indexOf(b)))) b=p; } return b; }
 void vai(P io) throws InterruptedException { q.add(io); while(med==0||pross()!=io) wait(100); for(P x:q){ if(x==io) break; x.sorp++; } q.remove(io); med--; Traccia.evento("VISITA",io.id,io.tipo); notifyAll(); }
 public synchronized void visitaUrgente(int id) throws InterruptedException { Traccia.evento("ARRIVA",id,0,-1); vai(new P(0,-1,id)); }
 public synchronized void visitaProgrammata(int n,int id) throws InterruptedException { Traccia.evento("ARRIVA",id,1,n); vai(new P(1,n,id)); }
 public synchronized void visitaNonUrgente(int id) throws InterruptedException { Traccia.evento("ARRIVA",id,2,-1); vai(new P(2,-1,id)); }
 public synchronized void fineVisita(int id){ med++; Traccia.evento("FINE",id); notifyAll(); } }
