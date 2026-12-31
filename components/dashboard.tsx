"use client";
import { useEffect,useState } from "react";
import { createClient } from "@/lib/supabase";
import { idr,dateID } from "@/lib/format";
import { errorMessage } from "@/lib/error";
import { Status } from "@/components/status";
import { Cat } from "@/components/cat";
import { CountUp } from "@/components/count-up";
import { PageHeader } from "@/components/page-header";
import { toast } from "sonner";
import Link from "next/link";
import type { Transaction,Slip } from "@/lib/types";
type Summary={personal:number;betting:number;deposit:number;withdrawal:number;stake:number;payout:number;profit:number;pending:number;transactions:Transaction[];slips:Slip[];series:{date:string;net:number}[]};
const blank:Summary={personal:0,betting:0,deposit:0,withdrawal:0,stake:0,payout:0,profit:0,pending:0,transactions:[],slips:[],series:[]};
export function Dashboard() {
  const [data,setData]=useState(blank);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [signedOut,setSignedOut]=useState(false);
  useEffect(()=>{let live=true;
  (async()=>{try{const sb=createClient();
  const {data:{user},error:authError}=await sb.auth.getUser();
  if(authError&&authError.name!=="AuthSessionMissingError")throw authError;
  if(!user){setSignedOut(true);
  return;
  }const [a,t,s]=await Promise.all([sb.from("accounts").select("id,name,account_type,balance").eq("user_id",user.id),sb.from("transactions").select("id,type,amount,description,created_at,account_id").eq("user_id",user.id).order("created_at",{ascending:false}),sb.from("bet_slips").select("id,reference,platform,stake,total_odds,potential_payout,actual_payout,net_result,status,created_at,notes").eq("user_id",user.id).order("created_at",{ascending:false}).limit(6)]);
  if(a.error)throw a.error;
  if(t.error)throw t.error;
  if(s.error)throw s.error;
  const accounts=a.data??[],tx=(t.data??[]) as Transaction[],slips=(s.data??[]) as Slip[];
  const sum=(type:string)=>tx.filter(x=>x.type===type).reduce((n,x)=>n+Number(x.amount),0);
  const settled=slips.filter(x=>x.status!=="pending");
  const profit=settled.reduce((n,x)=>n+Number(x.net_result??0),0);
  const personal=Number(accounts.find(x=>x.account_type==="personal")?.balance??0),betting=Number(accounts.find(x=>x.account_type==="betting")?.balance??0);
  if(live)setData({personal,betting,deposit:sum("deposit"),withdrawal:sum("withdrawal"),stake:sum("stake"),payout:sum("payout")+sum("cashout"),profit,pending:slips.filter(x=>x.status==="pending").reduce((n,x)=>n+Number(x.stake),0),transactions:tx.slice(0,8),slips,series:[]});
  }catch(e){if(live){setError(errorMessage(e,"Penyebab tidak diketahui."));
  toast.error("Data gagal dimuat");
  }}finally{if(live)setLoading(false);
  }})();
  return()=>{live=false}},[]);
  const value = (n: number) => (loading ? <span className="skeleton" /> : <CountUp value={n} />);
  const stats = [
    { label: "Total kekayaan", amount: data.personal + data.betting, sub: "Personal + betting", tone: "lead" },
    { label: "Personal wallet", amount: data.personal, sub: "Dana pribadi", tone: "" },
    { label: "Betting wallet", amount: data.betting, sub: "Saldo platform", tone: "" },
    { label: "Laba/rugi betting", amount: data.profit, sub: "Dari 6 slip terbaru", tone: data.profit > 0 ? "positive" : data.profit < 0 ? "negative" : "" },
    { label: "Stake menunggu", amount: data.pending, sub: "Dari 6 slip terbaru", tone: "" },
  ];
  const header = <PageHeader title="Overview" subtitle="Posisi saldo dan aktivitas terakhir." action={<Link className="btn" href="/finance">Catat transaksi</Link>} />;
  const catLine = loading ? "Sebentar, lagi ngendus datamu…" : signedOut ? "Meong! Login dulu yuk." : error ? "Aduh, datanya belum ketangkap." : data.pending > 0 ? "Masih ada slip yang menunggu hasil." : "Semua tenang. Elus aku dulu boleh.";

  return (
    <>
      {header}
      <div className="cat-hero">
        <Cat size={112} interactive />
        <p className="bubble">{catLine}</p>
      </div>
      {signedOut && (
        <div className="notice">
          <span>Kamu belum login, jadi data belum bisa ditampilkan.</span>
          <Link className="btn secondary" href="/settings">Buka halaman login</Link>
        </div>
      )}
      {error && (
        <div className="notice" role="alert">
          <span>Data gagal dimuat. Muat ulang halaman untuk mencoba lagi.<br /><span className="meta">Detail: {error}</span></span>
          <button className="btn secondary" onClick={() => location.reload()}>Muat ulang</button>
        </div>
      )}
      <div className="stats">
        {stats.map((m) => (
          <div className={`stat ${m.tone === "lead" ? "lead" : ""}`} key={m.label}>
            <span className="muted">{m.label}</span>
            <strong className={m.tone}>{value(m.amount)}</strong>
            <span className="meta">{m.sub}</span>
          </div>
        ))}
      </div>
      <div className="split">
        <section className="panel">
          <h2>Arus betting wallet</h2>
          <dl className="rows">
            <div><dt>Total deposit</dt><dd>{value(data.deposit)}</dd></div>
            <div><dt>Total penarikan</dt><dd>{value(data.withdrawal)}</dd></div>
            <div><dt>Total stake</dt><dd>{value(data.stake)}</dd></div>
          </dl>
          <Link href="/analytics">Lihat analytics</Link>
        </section>
        <section className="panel flush">
          <div className="panel-head"><h2>Transaksi terakhir</h2><Link href="/transactions">Lihat semua</Link></div>
          {data.transactions.length ? (
            <div className="table-wrap"><table>
              <thead><tr><th>Tanggal</th><th>Tipe</th><th>Keterangan</th><th className="num">Nominal</th></tr></thead>
              <tbody>{data.transactions.map((x) => <tr key={x.id}><td>{dateID(x.created_at)}</td><td>{x.type}</td><td>{x.description ?? "—"}</td><td className="num">{idr(x.amount)}</td></tr>)}</tbody>
            </table></div>
          ) : (
            <div className="empty"><b>Belum ada transaksi</b><p className="muted">Catat pemasukan pertama supaya saldo mulai terlacak.</p><Link href="/finance">Catat transaksi</Link></div>
          )}
        </section>
      </div>
      <section className="panel flush">
        <div className="panel-head"><h2>Slip terakhir</h2><Link href="/betting">Lihat semua</Link></div>
        {data.slips.length ? (
          <div className="table-wrap"><table>
            <thead><tr><th>Referensi</th><th>Platform</th><th className="num">Stake</th><th>Status</th></tr></thead>
            <tbody>{data.slips.map((x) => <tr key={x.id}><td>{x.reference}</td><td>{x.platform}</td><td className="num">{idr(x.stake)}</td><td><Status value={x.status} /></td></tr>)}</tbody>
          </table></div>
        ) : (
          <div className="empty"><b>Belum ada slip</b><p className="muted">Slip yang kamu catat akan muncul di sini.</p><Link href="/betting">Buat slip</Link></div>
        )}
      </section>
    </>
  );
}
