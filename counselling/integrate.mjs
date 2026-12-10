import { readFileSync } from 'node:fs';

const workflow = ['appointments.js', 'close-case.js', 'action-plan.js', 'shared-results.js', 'case-panels.js', 'fixtures.js']
  .map(file => readFileSync(new URL(file, import.meta.url), 'utf8').trim())
  .join('\n\n');
const startMarker = '/* Counselling workflow start */';
const endMarker = '/* Counselling workflow end */';
const workflowBlock = `${startMarker}\n${workflow}\n${endMarker}`;

function replaceOnce(bundle, original, updated) {
  const start = bundle.indexOf(original);
  if (start < 0 || bundle.indexOf(original, start + original.length) >= 0) {
    throw new Error(`Counselling workflow could not locate a unique anchor: ${original.slice(0, 80)}`);
  }
  return bundle.slice(0, start) + updated + bundle.slice(start + original.length);
}

function replaceSection(bundle, from, to, content) {
  const start = bundle.indexOf(from);
  const end = start < 0 ? -1 : bundle.indexOf(to, start + from.length);
  if (end < 0) throw new Error(`Counselling workflow could not locate the section beginning with ${from.slice(0, 80)}`);
  return replaceOnce(bundle, bundle.slice(start, end), content);
}

function addCaseHeaderEventReferral(html) {
  const exportAction = 'children:`Export report`}),';
  const referralAction = 'canReferCounsellingEvent(f,t)&&F.jsx("button",{type:"button",className:"btn btn--ghost",onClick:()=>l({referToEvent:true}),children:"Refer to event"}),';
  if (html.includes(exportAction + referralAction)) return html;
  return replaceOnce(html, exportAction, exportAction + referralAction);
}

function addCaseFinalOutcome(html) {
  if (html.includes('F.jsx(CounsellingCloseCaseDialog,{c:f,')) return html;
  let updated = replaceOnce(html, 'u&&(0,F.jsx)(ts,{c:f,onClose:()=>d(!1)})',
    'u&&F.jsx(CounsellingCloseCaseDialog,{c:f,onClose:()=>d(!1)})');
  const nextPanel = 'R(h,`jobseekerData`,`R`)&&(0,F.jsxs)(B,{title:`Jobseeker`';
  updated = replaceOnce(updated, nextPanel, 'F.jsx(CounsellingFinalOutcome,{record:f}),' + nextPanel);
  return replaceSection(updated, 'function ts({c:e,onClose:t}){', 'function ns(){', '');
}

export function updateCounsellingStandalone(html) {
  if (html.includes(startMarker)) {
    return addCaseFinalOutcome(addCaseHeaderEventReferral(replaceSection(html, startMarker, endMarker, `${startMarker}\n${workflow}\n`)));
  }

  // The standalone demo embeds a compiled React app. Keep the wiring to that app in this file.
  let updated = replaceOnce(html, 'return{officers:[', 'return seedCounsellingTestCase({officers:[');
  updated = replaceOnce(updated, 'audit:[]}}var Er=', 'audit:[]})}var Er=');
  updated = replaceOnce(updated, 'e.jobseekerId===`j6`&&!n.bookings.some(t=>t.id===e.id))),n}}catch{}return e}',
    'e.jobseekerId===`j6`&&!n.bookings.some(t=>t.id===e.id))),seedCounsellingTestCase(n)}}catch{}return e}');

  const openCaseResults = 'onReschedule:d}),R(e.role,`sessionResult`,`R`)';
  updated = replaceSection(updated, openCaseResults, '(0,F.jsxs)(`ul`,{className:`actions-list`,children:[g.actions.map',
    `onReschedule:d}),R(e.role,"sessionResult","R")&&F.jsx(CounsellingSharedSessions,{db:t,caseId:g.id}),
F.jsx("h3",{className:"sub",children:"Next action plan"}),`);
  updated = replaceSection(updated, 'n(`Cancelled an appointment:', '},onClose:()=>l(null)})]})}function mi(',
    `n("Cancelled an appointment",c.a.caseId,i.state,draft=>{
  if (cancelCounsellingAppointment(draft,c.a.id,i,e,new Date().toISOString())) S(draft);
})`);
  updated = replaceOnce(updated, 'a=Sr(i,e);return a.length?', 'a=Sr(i,e).filter(appointment=>tr(appointment.at));return a.length?');
  updated = replaceOnce(updated,
    'n.rating.comment&&`“${n.rating.comment}”`]})]})}function bi(',
    'n.rating.comment&&`“${n.rating.comment}”`]}),F.jsx(CounsellingClosedCaseExtras,{db:t,counsellingCase:n})]})}function bi(');

  updated = replaceOnce(updated, 'n=e.appointments.filter(t=>t.result&&e.jobseekers.find',
    'n=e.appointments.filter(t=>hasSharedCounsellingResult(t)&&e.jobseekers.find');
  updated = replaceOnce(updated, 'children:e.id})]})},...n?[{key:`c`,header:`Counsellor`',
    `children:e.id}),
!n&&e.status==="Open"&&hasPendingCancellation(r,e.id)&&F.jsx(z,{tone:"amber",children:"Cancellation to review"})]})},
...n?[{key:\`c\`,header:\`Counsellor\``);
  updated = replaceOnce(updated, 'value:e=>Sr(r,e.id)[0]?.at??``,render:e=>N(Sr(r,e.id)[0]?.at,!0)',
    'value:e=>Sr(r,e.id).find(appointment=>tr(appointment.at))?.at??``,render:e=>N(Sr(r,e.id).find(appointment=>tr(appointment.at))?.at,!0)');
  updated = replaceOnce(updated, 'l&&(0,F.jsx)(Zo,{a:l,c:d(l),onClose:()=>u(null)})',
    'l&&F.jsx(CounsellingAppointmentDialog,{a:l,c:d(l),onClose:()=>u(null)},l.id)');

  const reportRow = '${t.status}${t.result?`<br>${e(t.result)}`:``}';
  updated = replaceOnce(updated, reportRow,
    '${counsellingAttendance(t)??t.status}${counsellingSharedPlan(t)?`<br>${e(counsellingSharedPlan(t))}`:``}');
  updated = replaceSection(updated, '(0,F.jsx)(B,{title:`Appointments and session results`', 'R(h,`rating`,`R`)',
    `F.jsx(CounsellingAppointments,{appointments:b,role:h,isOpen:v,onOpen:a,onSetNext:()=>s(true)}),
F.jsx(CounsellingActionPlan,{actions:f.actions,role:h,isOpen:v,onEdit:l}),`);
  updated = replaceOnce(updated, 'i&&(0,F.jsx)(Zo,{a:i,c:f,onClose:()=>a(null)})',
    'i&&b.some(appointment=>appointment.id===i)&&F.jsx(CounsellingAppointmentDialog,{a:b.find(appointment=>appointment.id===i),c:f,onClose:()=>a(null)},i)');
  updated = replaceOnce(updated, 'c&&(0,F.jsx)(es,{c:f,actionId:c.id,onClose:()=>l(null)})',
    'c&&F.jsx(CounsellingActionDialog,{c:f,actionId:c.id,referToEvent:c.referToEvent,onClose:()=>l(null)},c.id??(c.referToEvent?"event":"action"))');
  updated = replaceSection(updated, 'function Zo({a:e,c:t,onClose:n}){', 'function Qo(', '');
  updated = replaceSection(updated, 'function es({c:e,actionId:t,onClose:n}){', 'function ts(', '');
  updated = replaceSection(updated, 'function cs(){let{db:e}=I(),t=e.appointments', 'var ls={Selangor:',
    'function cs(){return F.jsx(CounsellingEisResults,{})}\n');

  updated = replaceOnce(updated, 'data:`Result of each session, sent to the jobseeker`',
    'data:`Attendance and the shared next action plan. The counsellor’s internal session note is stored separately.`');
  updated = replaceOnce(updated, 'appointment:`Own appointments; reschedules and sets the session place.`',
    'appointment:`Own appointments. Reschedules, sets the session place and reviews cancellations on open cases.`');
  updated = replaceOnce(updated, 'noShow:`Own appointments. The system closes the case at the no-show limit.`',
    'noShow:`Own appointments. Absences without notice count towards the limit for closing the case.`');
  updated = replaceOnce(updated, 'The case closes at this number of no-shows. Sample value: 3.',
    'The case closes at this number of absences without notice. Sample value: 3.');

  const mount = updated.match(/\(0,[\w$]+\.createRoot\)\(document\.getElementById\(`root`\)\)/)?.[0];
  if (!mount) throw new Error('Counselling workflow could not locate the app mount point.');
  return addCaseFinalOutcome(addCaseHeaderEventReferral(replaceOnce(updated, mount, `\n${workflowBlock}\nDr.push(counsellingTestRole);\n${mount}`)));
}
