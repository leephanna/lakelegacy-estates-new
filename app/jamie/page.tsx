import Link from 'next/link';
import {rpc} from '../../lib/workspace';
import {leadView} from '../../lib/lead-view.mjs';
import {login,logout,save} from './actions';
import styles from '../workspace.module.css';

export const metadata={title:'Jamie Hub',robots:{index:false,follow:false}};
type Lead={id:string,name:string,email:string,kind:string,message:string,status:string,created_at:string,updated_at:string};
type Revision={id:string,headline:string,description:string,created_at:string,active:boolean,approved_at:string|null,restored_from:string|null};
type Dashboard={leads:Lead[],editor:boolean,history:Revision[]};
const date=(value:string)=>new Date(value).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'});

export default async function Jamie({searchParams}:{searchParams:Promise<{notice?:string,preview?:string}>}) {
  const {notice,preview}=await searchParams;
  const data:Dashboard|null=await rpc('dashboard').catch(()=>null);
  if(!data)return <div className={styles.shell}>
    <header><small>LAKE &amp; LEGACY · PRIVATE</small><h1>Jamie Hub</h1></header>
    {process.env.ESTATE_WORKSPACE_ENABLED==='true'?<article>
      <h2>Sign in to your workspace</h2>
      {notice==='denied'&&<p role="alert">Unable to sign in. Check your account and access.</p>}
      <form action={login}>
        <label>Email<input name="email" type="email" required autoComplete="username"/></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password"/></label>
        <button>Sign in</button>
      </form></article>:<p>Private access is not enabled.</p>}
  </div>;
  const count=data.leads.filter(l=>l.status==='new').length;
  const active=data.history.find(r=>r.active);
  const selected=data.history.find(r=>r.id===preview) || active;
  return <div className={styles.shell}>
    <header><small>LAKE &amp; LEGACY · JAMIE HUB</small>
      <h1>{count?count+' new '+(count===1?'inquiry':'inquiries'):'No new inquiries'}</h1>
      <p>Review requests in your inbox. Nothing sends automatically.</p></header>
    <form action={logout}><Link href="/hub">Confidence Hub</Link><button>Sign out</button></form>
    {notice==='saved'&&<p role="status">Changes saved.</p>}
    {notice==='refresh'&&<p role="alert">Changes could not be saved. Review the latest version and try again.</p>}
    <h2>Lead inbox</h2><small>Latest 100 · Central time</small>
    {!data.leads.length&&<p>New requests will appear here.</p>}
    {data.leads.map(l=>{
      const view=leadView(l);
      return <details key={l.id}><summary>{l.name} · {view.source} · {l.status}</summary>
        <p>{date(l.created_at)} · Intent — {l.kind.replaceAll('_',' ')}</p>
        <p><strong>Next step</strong> {view.next}</p>
        <p>{l.email}</p>
        {view.fields.map(([label,value])=><p key={label}><strong>{label}</strong> {value}</p>)}
        <form action={save}>
          <input type="hidden" name="mode" value="status"/>
          <input type="hidden" name="id" value={l.id}/>
          <input type="hidden" name="version" value={l.updated_at}/>
          <label>Status<select name="status" defaultValue={l.status}>
            {['new','reviewed','waiting','closed'].map(s=><option key={s}>{s}</option>)}
          </select></label><button>Save status</button>
        </form>
      </details>;
    })}
    <details open={Boolean(preview)}><summary>Website · Homepage introduction</summary>
      <p>Private preview only. Approval does not publish changes.</p>
      {selected&&<article><small>{selected.active?'Approved preview':selected.approved_at?'Previous version':'Draft preview'}</small>
        <header><h2 style={{color:'white'}}>{selected.headline}</h2><p>{selected.description}</p></header>
        {data.editor&&!selected.active&&<form action={save}>
          <input type="hidden" name="id" value={selected.id}/>
          <input type="hidden" name="current" value={active?.id||''}/>
          <button name="mode" value={selected.approved_at?'restore':'approve'}>
            {selected.approved_at?'Restore this version':'Approve for preview'}</button>
        </form>}</article>}
      {data.editor&&<form action={save} key={selected?.id}>
        <label>Headline<input name="headline" defaultValue={selected?.headline} required maxLength={110}/></label>
        <label>Introduction<textarea name="description" defaultValue={selected?.description} required maxLength={240}/></label>
        <button name="mode" value="draft">Save draft and preview</button>
      </form>}
      <h3>Revision history</h3>
      {data.history.map(r=><section key={r.id}>
        <small>{date(r.created_at)} · {r.active?'Current':r.approved_at?'Archived':'Draft'} {r.restored_from?'· Restored':''}</small>
        <p>{r.headline}</p><Link href={'/jamie?preview='+r.id}>Preview version</Link>
      </section>)}
    </details>
  </div>;
}
