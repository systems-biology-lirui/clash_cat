import { useState } from 'react';
import { Cat } from '../Cat';
import { LaptopCat, SiteIcon } from '../icons';

const plans = [
  { name: '喵喵流量包', link: 'https://meow.example/sub/demo', cat: '桃子' },
  { name: '薄荷小站', link: 'https://mint.example/sub/demo', cat: '薄荷' },
  { name: '云朵小站', link: 'https://cloud.example/sub/demo', cat: '云朵' },
];
const sites = [
  { name: 'YouTube', kind: 'video', cost: 8 },
  { name: 'ChatGPT', kind: 'ai', cost: 2 },
  { name: 'GitHub', kind: 'code', cost: 1 },
] as const;
type Step = 'home' | 'pay' | 'ready' | 'trial' | 'plans' | 'shop' | 'providers' | 'import' | 'map';
const primary = 'mc-btn mc-btn--primary', ghost = 'mc-btn mc-btn--ghost';

export function Welcome({ choose, sample }: { choose: () => void; sample: () => void }) {
  const [step, go] = useState<Step>('home');
  const [plan, setPlan] = useState(plans[0]);
  const [remaining, setRemaining] = useState(24);
  const [connected, connect] = useState(false);
  const [site, setSite] = useState('');
  const [visit, setVisit] = useState(0);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);
  const [origin, setOrigin] = useState<Step>('home');

  function importFrom(from: Step) {
    setOrigin(from); setLink(''); setError(''); go('import');
  }
  function finish(p: typeof plan) {
    setPlan(p); setSite(''); setError(''); go('map');
  }
  function reset() {
    go('home'); connect(false); setRemaining(24); setSite(''); setHelp(false); setError('');
  }
  const map = step === 'trial' || step === 'map';
  const heading = {
    home: '导入你的配置', pay: '跟小猫学会第一次连接', ready: '体验订阅已导入',
    trial: '选一个网站试试看', plans: '接下来，用哪份订阅？', shop: '喵喵流量包',
    providers: '挑一家示例服务商', import: '导入订阅链接', map: '你的猫咪地图',
  };
  return <div className="mc-welcome">
    {step !== 'home' && <div className="mc-welcome-tools"><span className="mc-pill">本地模拟</span>
      {connected && <button className="mc-welcome-link mc-welcome-help" aria-expanded={help} onClick={()=>setHelp(!help)}>微信卡顿？点我</button>}
      <button className="mc-welcome-link" onClick={reset}>重新开始</button></div>}
    {connected && help && <p>本地演示只模拟下方网站的访问，微信沿用你设备原来的连接。</p>}
    {!map && <Cat fur={step === 'home' ? 'lilac' : 'ginger'} size={68} whiskers blush blink />}
    <h2>{heading[step]}</h2>
    {step === 'home' && <>
      <p>选择已有的 YAML 文件，或将它拖到这里。</p>
      <button className={primary} onClick={choose}>选择配置文件</button>
      <div className="mc-welcome-links"><button onClick={() => { setPlan(plans[0]); importFrom('home'); }}>使用订阅链接</button>
        <button onClick={sample}>查看示例配置</button></div>
      <button className="mc-tutorial-link" onClick={() => go('pay')}>第一次使用，还没有配置？点这里体验 0.5 元新手教程包。</button>
    </>}
    {step === 'pay' && <>
      <p>教程包内含 24 MB 模拟流量，可在本次体验中使用。刷新后重置。</p>
      <button className={primary} onClick={() => go('ready')}>模拟支付 ¥0.50</button>
      <small>本次演示不会扣款。</small>
    </>}
    {step === 'ready' && <>
      <p>你的体验猫「桃子」准备好了，剩余 24 MB。</p>
      <button className={primary} onClick={() => { connect(true); go('trial'); }}>开启模拟连接</button>
    </>}
    {map && <>
      <p>{step === 'trial' ? '点一个网站，看小猫把这次访问送到哪里。' : plan.name + '已导入，点一个网站查看模拟路线。'}</p>
      <div className="mc-welcome-route" aria-label="模拟访问路线">
        <div><LaptopCat /><b>你的设备</b></div><i aria-hidden="true">→</i>
        <div><Cat fur={plan === plans[1] && step === 'map' ? 'sage' : 'ginger'} size={54} whiskers /><b>{step === 'trial' ? '桃子' : plan.cat}</b></div>
        <i aria-hidden="true">→{site && <span key={visit} className="mc-welcome-kitten"><Cat fur="ginger" size={17} mini /></span>}</i><div className="mc-welcome-destination"><SiteIcon kind={sites.find(s=>s.name===site)?.kind ?? 'web'} color="currentColor" size={30} />
          <b>{site || '待访问'}</b></div>
      </div>
      {step === 'trial' && <div className="mc-welcome-meter"><label htmlFor="mc-allowance">剩余 {remaining} / 24 MB</label>
        <progress id="mc-allowance" value={remaining} max={24} /></div>}
      <div className="mc-welcome-actions">{sites.map(s => <button key={s.name} className={ghost}
        disabled={step === 'trial' && s.cost > remaining} onClick={() => {
          setSite(s.name); setVisit(n=>n+1); if (step === 'trial') setRemaining(n=>Math.max(0,n-s.cost));
        }}>{s.name}{step === 'trial' && <small> · {s.cost} MB</small>}</button>)}</div>
      <span role="status">{step === 'trial' && !remaining ? '体验流量已用完，可以继续选择订阅。' : site && site + ' · 模拟访问成功'}</span>
      {step === 'trial' && site && <button className={primary} onClick={() => go('plans')}>继续选择订阅</button>}
    </>}
    {step === 'plans' && <div className="mc-welcome-actions"><button className={primary} onClick={() => go('shop')}>购买我们的流量包</button>
      <button className={ghost} onClick={() => go('providers')}>看看其他服务商</button></div>}
    {step === 'shop' && <><p>演示套餐 · 模拟购买后自动导入。</p><button className={primary} onClick={() => finish(plans[0])}>模拟购买并导入</button>
      <button className="mc-welcome-link" onClick={() => go('plans')}>返回选择</button></>}
    {step === 'providers' && <><p>以下是虚构的小站，选择一家领取示例订阅。</p>
      <div className="mc-welcome-actions">{plans.slice(1).map(p => <button key={p.name} className={ghost}
        onClick={() => { setPlan(p); importFrom('providers'); }}>{p.name}</button>)}</div>
      <button className="mc-welcome-link" onClick={() => go('plans')}>返回选择</button></>}
    {step === 'import' && <form className="mc-welcome-import" onSubmit={e => {
      e.preventDefault();
      const match = plans.find(p => p.link === link.trim());
      if (match) finish(match); else setError('本地演示请使用上方的示例链接。');
    }}>
      <p>{plan.name}的模拟订阅链接</p><code>{plan.link}</code>
      <button type="button" className="mc-welcome-link" onClick={() => { setLink(plan.link); setError(''); }}>填入示例链接</button>
      <label>订阅链接<input type="text" value={link} autoComplete="off" placeholder="把示例订阅链接粘贴到这里"
        onChange={e=>{setLink(e.target.value);setError('');}} /></label>
      {error && <small role="alert">{error}</small>}
      <button className={primary}>导入并查看地图</button>
      <button type="button" className="mc-welcome-link" onClick={() => go(origin)}>返回</button>
    </form>}
  </div>;
}
