function hasSharedCounsellingResult(appointment) {
  return Boolean(counsellingAttendance(appointment) || counsellingSharedPlan(appointment));
}

function CounsellingSharedSessions({ db, caseId, hideEmpty = false }) {
  const sessions = db.appointments.filter(appointment => appointment.caseId === caseId &&
    hasSharedCounsellingResult(appointment))
    .sort((a, b) => b.at.localeCompare(a.at));
  if (!sessions.length && hideEmpty) return null;
  return F.jsxs(F.Fragment, { children: [
    F.jsx('h3', { className: 'sub', children: 'Session Attendance and Results' }),
    F.jsx('ul', { className: 'results', children: sessions.length ? sessions.map(appointment => {
      const attendance = counsellingAttendance(appointment);
      const sharedPlan = counsellingSharedPlan(appointment);
      return F.jsxs('li', { children: [
        F.jsx('time', { dateTime: appointment.at, children: N(appointment.at) }),
        attendance && F.jsx('p', { children: attendance }),
        sharedPlan && F.jsxs('p', { children: [
          F.jsx('strong', { children: appointment.nextActionPlan ? 'Next action plan' : 'Session result' }), ' — ', sharedPlan,
        ] }),
      ] }, appointment.id);
    }) : F.jsx('li', { className: 'muted', children: 'No session result yet.' }) }),
  ] });
}

function CounsellingClosedCaseExtras({ db, counsellingCase }) {
  const referrals = counsellingCase.actions.filter(action => action.eventInvite);
  return F.jsxs(F.Fragment, { children: [
    F.jsx(CounsellingSharedSessions, { db, caseId: counsellingCase.id, hideEmpty: true }),
    referrals.length > 0 && F.jsxs('div', { children: [
      F.jsx('h3', { className: 'sub', children: 'Event referrals' }),
      F.jsx('ul', { className: 'plain-list', children: referrals.map(action =>
        F.jsxs('li', { children: [F.jsx('strong', { children: action.eventInvite }), ' — ', action.text] }, action.id)) }),
    ] }),
  ] });
}

function CounsellingEisResults() {
  const { db } = I();
  const rows = db.appointments.flatMap(appointment => {
    const counsellingCase = db.cases.find(item => item.id === appointment.caseId);
    const jobseeker = db.jobseekers.find(person => person.id === counsellingCase?.jobseekerId);
    const attendance = counsellingAttendance(appointment);
    const sharedPlan = counsellingSharedPlan(appointment);
    if (!jobseeker?.eis || (!attendance && !sharedPlan)) return [];
    return [{ id: appointment.id, at: appointment.at, jobseeker: jobseeker.name,
      counsellor: vr(db, appointment.counsellorId), attendance, sharedPlan }];
  });
  return F.jsxs(F.Fragment, { children: [
    F.jsx(H, { title: 'EIS Counselling Results', desc: 'Counselling attendance and shared results of EIS jobseekers in Case Management.' }),
    F.jsx(B, { title: 'ECP counselling items', res: 'sessionResult', children: F.jsx(W, {
      caption: 'Counselling results of EIS jobseekers', rows, rowKey: row => row.id,
      initialSort: { key: 'at', dir: 'descending' }, empty: 'No counselling result for EIS jobseekers yet.', columns: [
        { key: 'js', header: 'Jobseeker', value: row => row.jobseeker },
        { key: 'at', header: 'Session date', value: row => row.at, render: row => N(row.at) },
        { key: 'c', header: 'Counsellor', value: row => row.counsellor },
        { key: 'attendance', header: 'Attendance', value: row => row.attendance ?? '—' },
        { key: 'result', header: 'Shared result', value: row => row.sharedPlan ?? '—' },
      ],
    }) }),
  ] });
}
