'use client';
import { useState } from 'react';
import type { training } from '../../lib/training.mjs';

export default function Practice({data}:{data: typeof training}) {
  const [answers,setAnswers] = useState<Record<number,number>>({});
  const [checked,setChecked] = useState<string[]>([]);
  const [notice,setNotice] = useState('');
  const total = data.protocol.flatMap(p=>p.items).length;
  return <>
    <details open><summary>Showing checklist · {checked.length}/{total}</summary>
      <progress max={total} value={checked.length} />
      {data.protocol.map(p=><section key={p.step}><h3>{p.step}</h3>
        {p.items.map(item=><label key={item}><input type="checkbox" checked={checked.includes(item)}
          onChange={e=>setChecked(e.target.checked?[...checked,item]:checked.filter(x=>x!==item))}/> {item}</label>)}
      </section>)}
      <button onClick={()=>setChecked([])}>Reset for another showing</button>
    </details>
    <details><summary>Conversation starters</summary>
      <p>Use only with permission. Check facts and replace placeholders before sharing.</p>
      {data.scripts.map(([title,text])=><section key={title}><h3>{title}</h3><p>{text}</p>
        <button onClick={async()=>{try{await navigator.clipboard.writeText(text);setNotice(title+' copied.')}
          catch{setNotice('Select the text to copy it manually.')}}}>Copy draft</button></section>)}
      <p role="status">{notice}</p>
    </details>
    <details><summary>Respond to concerns</summary>
      {data.objections.map(o=><section key={o.objection}><h3>{o.objection}</h3>
        <p>{o.response}</p><small>{o.principle}</small></section>)}
    </details>
    <details><summary>Practice · {data.quiz.filter((q,i)=>answers[i]===q.correct).length} of {data.quiz.length} correct</summary>
      {data.quiz.map((q,i)=><section key={q.q}><h3>{q.q}</h3>
        {q.a.map((a,j)=><label key={a}><input type="radio" name={'q'+i} checked={answers[i]===j}
          onChange={()=>setAnswers({...answers,[i]:j})}/> {a}</label>)}
        {i in answers && <p role="status">{answers[i]===q.correct?'Correct. ':'Try again. '}{q.explain}</p>}
      </section>)}<button onClick={()=>setAnswers({})}>Start again</button>
    </details>
  </>;
}
