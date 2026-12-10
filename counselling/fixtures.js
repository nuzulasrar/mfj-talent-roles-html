const counsellingTestJobseeker = {
  id: 'counselling-test-jobseeker',
  name: 'Counselling Test Jobseeker',
};
const counsellingTestCaseId = 'CC-DEMO-TEST';
const counsellingTestRole = {
  id: 'jobseeker-counselling-test', dept: 'counselling', role: 'jobseeker', scope: 'own',
  name: counsellingTestJobseeker.name, jobseekerId: counsellingTestJobseeker.id,
  roleLabel: 'Jobseeker (Counselling Test)', scopeLabel: 'Sample case and appointments',
  blurb: 'Test appointment cancellation, attendance and the shared action plan.',
};

function seedCounsellingTestCase(db) {
  if (db.cases.some(item => item.id === counsellingTestCaseId)) return db;
  const counsellorId = 'k1';
  const counsellor = db.counsellors.find(person => person.id === counsellorId);
  const state = counsellor?.state ?? 'Selangor';
  const bookingId = 'BK-DEMO-TEST';
  const appointments = [-3, -2, -1, 3].map((days, index) => ({
    id: `AP-DEMO-TEST-${index + 1}`,
    caseId: counsellingTestCaseId,
    counsellorId,
    at: P(days, '11:00'),
    sessionType: 'Face-to-face',
    place: 'PERKESO Shah Alam, Counselling Room 1',
    status: 'Scheduled',
  }));
  db.appointments.push(...appointments);
  db.jobseekers.push({
    ...counsellingTestJobseeker, state,
    ic: '000000000000', email: 'counselling.test@example.com', education: 'Diploma',
    eis: true, monthsWithoutJob: 6, failedInterviews: 3, unsuccessfulApplications: 15, resumeScore: 58,
    cancellations: 0,
  });
  db.bookings.push({
    id: bookingId, jobseekerId: counsellingTestJobseeker.id,
    counsellorId, sessionType: appointments[0].sessionType, at: appointments[0].at,
    status: 'Accepted', requestedAt: P(-6), answeredAt: P(-5), caseId: counsellingTestCaseId,
  });
  db.cases.push({
    id: counsellingTestCaseId, jobseekerId: counsellingTestJobseeker.id, counsellorId, bookingId,
    status: 'Open', receivedAt: P(-6), openedAt: P(-5), noShows: 0, nextSession: appointments.at(-1).at,
    actions: [],
    history: [{ at: P(-5), by: counsellor?.name ?? 'System', action: 'Opened a sample counselling case' }],
  });
  return db;
}
