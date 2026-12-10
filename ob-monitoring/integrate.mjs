import { readFileSync } from 'node:fs';

const route = '/app/ob-monitoring';
const source = ['fixtures.js', 'module.js']
  .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8').trim())
  .join('\n\n');
export const monitoringStyles = readFileSync(new URL('./module.css', import.meta.url), 'utf8').trim();

function anchor(bundle, pattern, label) {
  const matches = [...bundle.matchAll(new RegExp(pattern, 'g'))];
  if (matches.length !== 1) {
    throw new Error(`OB Monitoring requires one ${label} in the React bundle; found ${matches.length}.`);
  }
  return matches[0];
}

function replace(bundle, pattern, label, replacement) {
  const match = anchor(bundle, pattern, label);
  const next = replacement(...match);
  return bundle.slice(0, match.index) + next + bundle.slice(match.index + match[0].length);
}

function moduleScript(adapter) {
  return `/* OB Monitoring module start */
${source}
/* OB Monitoring module end */
${adapter}`;
}

export function integrateMonitoring(bundle) {
  const [, jsx, Route, Guard, roles, referralPage] = anchor(bundle,
    /\(0,([\w$]+)\.jsx\)\(([\w$]+),\{path:`ta-referrals\/uploads`,element:\(0,\1\.jsx\)\(([\w$]+),\{dept:`talent`,roles:([\w$]+),what:`Case Management referrals`,children:\(0,\1\.jsx\)\(([\w$]+),\{\}\)\}\)\}\),/,
    'Case Management referrals route');
  const [navItem, group, , , showForTalent, canAccess] = anchor(bundle,
    /\{to:`\/app\/ta-referrals`,label:`TA Referrals`,dept:`talent`,group:([\w$]+),show:\(([\w$]+),([\w$]+)\)=>([\w$]+)\(\2,\3\)&&([\w$]+)\(\2,`talentList`,`R`\)\},/,
    'TA Referrals navigation item');

  const trackingStart = bundle.lastIndexOf(`function ${referralPage}(){`);
  const trackingEnd = bundle.indexOf('function ', trackingStart + 9);
  if (trackingStart < 0 || trackingEnd < 0) throw new Error('OB Monitoring could not find the referral tracking screen.');
  const tracking = bundle.slice(trackingStart, trackingEnd);
  const [, dbVar, useStore] = anchor(tracking, /let\{db:([\w$]+),mutate:[\w$]+\}=([\w$]+)\(\),/, 'referral store');
  const monitoringState = /\[([\w$]+),[\w$]+\]=\(0,([\w$]+)\.useState\)\(((?!null\))[\w$]+)\)/;
  const [, progressVar, React, readLegacyProgress] = anchor(tracking, monitoringState, 'referral monitoring state');
  const [, getReferrals] = anchor(tracking, /\.useMemo\)\(\(\)=>([\w$]+)\([\w$]+,[\w$]+\),\[[\w$]+,[\w$]+\]\)/, 'scoped referrals');
  const [, referralRows] = anchor(bundle,
    /function [\w$]+\([\w$]+,[\w$]+\)\{return ([\w$]+)\.filter\([\w$]+=>[\w$]+\.role===`ta`\?[\w$]+\.taId===[\w$]+\.officerId:[\w$]+\([\w$]+,[\w$]+\.officers\.find/,
    'shared referral dataset');
  const [, getCaseStatus] = anchor(tracking, /value:[\w$]+=>([\w$]+)\([\w$]+\[[\w$]+\.id\]\)\.label/, 'case status');
  const [, MatchedVacancies] = anchor(tracking, /\(0,[\w$]+\.jsx\)\(([\w$]+),\{item:[\w$]+,recommended:/, 'matched vacancies');
  const [, Stat] = anchor(tracking, /\(0,[\w$]+\.jsx\)\(([\w$]+),\{label:`Case Referrals`,/, 'stat card');
  const [, Badge] = anchor(tracking, /\(0,[\w$]+\.jsx\)\(([\w$]+),\{tone:`blue`,children:`OB Public`\}\)/, 'status badge');
  const [, Modal] = anchor(bundle, /\(0,[\w$]+\.jsx\)\(([\w$]+),\{open:!0,size:`xl`,title:`Matched Vacancies – /, 'shared dialog');
  const [, Field] = anchor(bundle, /\(0,[\w$]+\.jsx\)\(([\w$]+),\{label:`Verified Job Interviews Attended`,/, 'form field');
  const [, formatDate] = anchor(bundle, /function ([\w$]+)\([\w$]+,[\w$]+=!1\)\{return [\w$]+\?new Date\([\w$]+\)\.toLocaleDateString\(`en-MY`,\{day:`numeric`/, 'date formatter');
  const [, icons] = anchor(bundle, /var ([\w$]+)=\{assignment_turned_in:`<svg/, 'icon library');
  const [, Link] = anchor(tracking, /\(0,[\w$]+\.jsx\)\(([\w$]+),\{to:`\/app\/ta-referrals\/uploads`,end:!0,/, 'referral link');

  let updated = replace(tracking, monitoringState,
    'referral monitoring state', () => `${progressVar}=obMonitoringModule.readProgress(${dbVar})`);
  updated = replace(updated,
    /[\w$]+=\([\w$]+,[\w$]+\)=>\{[\w$]+\([\w$]+=>\{let [\w$]+=\{\.\.\.[\w$]+,\[[\w$]+\]:\{\.\.\.[\w$]+\[[\w$]+\],\.\.\.[\w$]+\}\};try\{localStorage\.setItem\([\w$]+,JSON\.stringify\([\w$]+\)\)\}catch\{\}return [\w$]+\}\)\},/,
    'legacy monitoring write', () => '');
  updated = replace(updated,
    /[\w$]+\(([\w$]+),([\w$]+)\),([\w$]+)\((`Saved TA monitoring for [^`]+`),\1,([\w$]+)\.state,\(\)=>\{\}\)/,
    'referral monitoring save', (_, id, changes, mutate, message, item) =>
      `${mutate}(${message},${id},${item}.state,obMonitoringModule.patchProgress(${id},${changes}))`);
  updated = replace(updated,
    /[\w$]+\([\w$]+\.id,\{recommended:\[\.\.\.[\w$]+\[[\w$]+\.id\]\.recommended\?\?\[\],([\w$]+)\]\}\),([\w$]+)\((`Recommended vacancy [^`]+`),([\w$]+)\.id,\4\.state,\(\)=>\{\}\)/,
    'referral vacancy recommendation', (_, vacancy, mutate, message, item) =>
      `${mutate}(${message},${item}.id,${item}.state,obMonitoringModule.patchProgress(${item}.id,record=>({recommended:[...new Set([...(record.recommended??[]),${vacancy}])]})))`);
  updated = replace(updated, /desc:`EIS month-7 referrals and OB Public six-month monitoring\.[^`]+`/,
    'referral page description', (description) =>
      `${description},children:(0,${jsx}.jsx)(${Link},{to:${JSON.stringify(route)},className:"btn btn--ghost",children:"Open OB Monitoring"})`);
  bundle = bundle.slice(0, trackingStart) + updated + bundle.slice(trackingEnd);

  bundle = replace(bundle, /([\w$]+)=([\w$]+)\(\),[\w$]+=([\w$]+)\(([\w$]+),[\w$]+\)\.filter\([\w$]+=>![\w$]+\|\|[\w$]+\.state===/,
    'report reading monitoring progress', (match, progress, read, referrals, db) => {
      if (read !== readLegacyProgress || referrals !== getReferrals) throw new Error('Unexpected referral report data source.');
      return match.replace(`${progress}=${read}()`, `${progress}=obMonitoringModule.readProgress(${db})`);
    });
  bundle = replace(bundle, /localStorage\.removeItem\([\w$]+\),[\w$]+\([\w$]+\(\)\)/,
    'demo reset', (reset) => `localStorage.removeItem("mfj-ta-cm-referrals-v1"),${reset}`);

  bundle = bundle.replace(navItem, () => navItem +
    `{to:${JSON.stringify(route)},label:"OB Monitoring",dept:"talent",group:${group},show:(role,dept)=>${showForTalent}(role,dept)&&${canAccess}(role,"obMonitoring","R")},`);
  bundle = replace(bundle, /path:`talent-match`,element:/, 'Talent Match Hub route', (nextRoute) =>
    `path:"ob-monitoring",element:(0,${jsx}.jsx)(${Guard},{res:"obMonitoring",dept:"talent",roles:${roles},what:"OB Monitoring",children:(0,${jsx}.jsx)(obMonitoringModule.MonitoringPage,{})})}),(0,${jsx}.jsx)(${Route},{${nextRoute}`);

  bundle = replace(bundle, /talentList:\{label:`Talent list`/, 'Talent list permission', (next) =>
    `obMonitoring:{label:"OB Monitoring",srs:"SRS-TA · Demo",data:"Verified attendance, motivation assessment, recommendations and supporting evidence"},${next}`);
  bundle = replace(bundle, /\bta:\{workspace:`R`,/, 'TA access matrix', (entry) => `${entry}obMonitoring:"RU",`);
  bundle = replace(bundle, /\btaSupervisor:\{workspace:`R`,/, 'TA Supervisor access matrix', (entry) => `${entry}obMonitoring:"RU",jobPosting:"R",`);
  bundle = replace(bundle, /\bta:\{workspace:`Own work\./, 'TA permission conditions', () =>
    'ta:{obMonitoring:"Read and update monitoring for cases assigned to you.",workspace:`Own work.');
  bundle = replace(bundle, /\btaSupervisor:\{workspace:`Within their data scope\./, 'TA Supervisor permission conditions', () =>
    'taSupervisor:{obMonitoring:"Read and update monitoring for referrals within your data scope.",jobPosting:"View vacancies within your data scope.",workspace:`Within their data scope.');

  const adapter = {
    React, useStore, getReferrals, readLegacyProgress, getCaseStatus, formatDate,
    can: canAccess, Stat, Badge, Field, Modal, MatchedVacancies, icons,
  };
  const init = `${referralRows}.push(...createObMonitoringMockReferrals(${formatDate}));\nconst obMonitoringModule = createObMonitoringModule({${Object.entries(adapter)
    .map(([name, symbol]) => `${name}:${symbol}`).join(',')}});`;
  return replace(bundle, /\(0,[\w$]+\.createRoot\)\(document\.getElementById\(`root`\)\)/,
    'app mount point', (mount) => `\n${moduleScript(init)}\n${mount}`);
}


function wireStageAwareViews(bundle) {
  const match = bundle.match(/const obMonitoringModule = createObMonitoringModule\(\{[^\n]*getCaseStatus:([\w$]+),/);
  if (!match) return bundle;
  const status = match[1].replace(/[^\w]/g, "\\$&");
  let updated = bundle.replace(/=\{month:([\w$]+)\.defaultMonth,interviews:/,
    (_, item) => `={stage:${item}.defaultStage??"IM",month:${item}.defaultMonth,interviews:`);
  const statusBody = new RegExp("function " + status + "\\(([\\w$]+)\\)\\{return \\1\\.recommendation===`Recommend Case Closure`[^}]*[\\s\\S]*?\\}\\}(?=function )");
  updated = updated.replace(statusBody, (_, record) => `function ${match[1]}(${record}){return obMonitoringModule.caseStatus(${record})}`);
  // Keep the older TA referral list consistent with the same saved stage and month.
  const oldListMonth = /value:([\w$]+)\[([\w$]+)\.id\]\.month,goal:6,label:`Month \$\{\1\[\2\.id\]\.month\} \/ 6`/;
  updated = updated.replace(oldListMonth, (_, progress, row) => {
    const record = `${progress}[${row}.id]`;
    return `value:${record}.month,goal:obMonitoringModule.periodOf(${record}),label:obMonitoringModule.stageOf(${record})+" · "+obMonitoringModule.monthLabel(${record})`;
  });
  updated = updated.replace(/([\w$]+)&&\(0,([\w$]+)\.jsx\)\([\w$]+,\{item:\1,initial:([\w$]+)\[\1\.id\],onSave:([\w$]+)=>[\w$]+\(\1\.id,\4\),onClose:\(\)=>[\w$]+\(null\)\}\)/,
    (form, item, jsx) => form.replace(new RegExp(`\\(0,${jsx}\\.jsx\\)\\([\\w$]+,\\{item:${item}`),
      `(0,${jsx}.jsx)(obMonitoringModule.MonitoringForm,{key:${item}.id,item:${item}`));
  updated = updated.replace(/Saved TA monitoring for \$\{([\w$]+)\} \(Month \$\{([\w$]+)\.month\}\/6\)/,
    (_, id, record) => `Saved TA monitoring for \${${id}} (\${obMonitoringModule.monthLabel(${record})})`)
    .replace(/\): Month \$\{([\w$]+)\.month\}\/6, Interviews/, (_, record) => `): \${obMonitoringModule.monthLabel(${record})}, Interviews`);
  return updated;
}

export function updateStandalone(html) {
  const js = /<script type="module">([\s\S]*?)<\/script>/;
  const css = /<style>([\s\S]*?)<\/style>/;
  const [, bundle] = anchor(html, js, 'standalone app script');
  const [, styles] = anchor(html, css, 'standalone app styles');
  const module = /\/\* OB Monitoring module start \*\/[\s\S]*?\/\* OB Monitoring module end \*\//;
  const moduleCss = /\/\* OB Monitoring styles start \*\/[\s\S]*?\/\* OB Monitoring styles end \*\//;
  const updated = wireStageAwareViews(module.test(bundle)
    ? replace(bundle, module, 'embedded module', () => moduleScript('').trimEnd())
    : integrateMonitoring(bundle));
  const cssBlock = `/* OB Monitoring styles start */\n${monitoringStyles}\n/* OB Monitoring styles end */`;
  const updatedStyles = moduleCss.test(styles)
    ? replace(styles, moduleCss, 'embedded styles', () => cssBlock)
    : `${styles}\n${cssBlock}\n`;
  return html.replace(css, () => `<style>${updatedStyles}</style>`)
    .replace(js, () => `<script type="module">${updated}</script>`);
}
