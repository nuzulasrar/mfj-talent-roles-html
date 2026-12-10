const counsellingAttendanceOptions = ['Attended', 'DNA without notice', 'DNA with earlier notice'];

function counsellingAttendance(appointment) {
  if (counsellingAttendanceOptions.includes(appointment.attendance)) return appointment.attendance;
  if (appointment.status === 'Held') return 'Attended';
  if (appointment.status === 'No-show') return 'DNA without notice';
}

function counsellingSharedPlan(appointment) {
  return appointment.nextActionPlan || appointment.result;
}

function isJobseekerCancellation(appointment) {
  return appointment.status === 'Cancelled' && appointment.cancelledBy === 'Jobseeker';
}

function hasPendingCancellation(db, caseId) {
  return db.appointments.some(appointment => appointment.caseId === caseId &&
    isJobseekerCancellation(appointment) && !appointment.cancellationReviewedAt);
}

function cancelCounsellingAppointment(db, appointmentId, jobseeker, reason, at) {
  const appointment = db.appointments.find(item => item.id === appointmentId);
  const currentCase = db.cases.find(item => item.id === appointment?.caseId && item.jobseekerId === jobseeker.id);
  if (currentCase?.status !== 'Open' || appointment?.status !== 'Scheduled' || !reason.trim()) return false;
  Object.assign(appointment, {
    status: 'Cancelled', cancelledBy: 'Jobseeker', cancelReason: reason.trim(), cancelledAt: at,
  });
  if (currentCase.nextSession === appointment.at) currentCase.nextSession = undefined;
  currentCase.history.push({ at, by: jobseeker.name, action: `Cancelled the appointment on ${N(appointment.at, true)}` });
  return true;
}

function recordCounsellingAttendance(db, caseId, appointmentId, counsellor, attendance, sessionNote, nextActionPlan, at) {
  const currentCase = db.cases.find(item => item.id === caseId);
  const appointment = db.appointments.find(item => item.id === appointmentId && item.caseId === caseId);
  if (counsellor.role !== 'counsellor' || currentCase?.status !== 'Open' ||
      currentCase.counsellorId !== counsellor.counsellorId || appointment?.status !== 'Scheduled' ||
      !counsellingAttendanceOptions.includes(attendance)) return false;

  const attended = attendance === 'Attended';
  if (attended ? !sessionNote : new Date(appointment.at) > new Date(at)) return false;
  appointment.status = attended ? 'Held' : 'No-show';
  appointment.attendance = attendance;
  appointment.sessionNote = sessionNote || undefined;
  appointment.nextActionPlan = nextActionPlan || undefined;
  appointment.resultAt = at;
  if (currentCase.nextSession === appointment.at) currentCase.nextSession = undefined;
  if (db.jobseekers.find(person => person.id === currentCase.jobseekerId)?.eis) currentCase.ecpAdded = true;
  currentCase.history.push({ at, by: counsellor.name, action: `Recorded attendance: ${attendance}` });
  if (attendance === 'DNA without notice') {
    currentCase.noShows = (currentCase.noShows ?? 0) + 1;
    if (currentCase.noShows >= db.settings.noShowLimit) {
      closeCounsellingCaseWithOutcome(db, caseId, null, noShowFinalOutcome, 'No-show limit reached', at, true);
    }
  }
  return true;
}

function reviewCounsellingCancellation(db, caseId, appointmentId, counsellor, at) {
  const currentCase = db.cases.find(item => item.id === caseId);
  const appointment = db.appointments.find(item => item.id === appointmentId && item.caseId === caseId);
  if (counsellor.role !== 'counsellor' || currentCase?.status !== 'Open' ||
      currentCase.counsellorId !== counsellor.counsellorId || !appointment ||
      !isJobseekerCancellation(appointment) || appointment.cancellationReviewedAt) return false;
  appointment.cancellationReviewedAt = at;
  appointment.cancellationReviewedBy = counsellor.name;
  currentCase.history.push({ at, by: counsellor.name, action: `Reviewed the cancellation for the appointment on ${N(appointment.at, true)}` });
  return true;
}

function CounsellingAppointmentDialog({ a: appointment, c: counsellingCase, onClose }) {
  const counsellor = L();
  const { db, mutate } = I();
  const [view, setView] = _.useState('menu');
  const [attendance, setAttendance] = _.useState('');
  const [sessionNote, setSessionNote] = _.useState('');
  const [nextActionPlan, setNextActionPlan] = _.useState('');
  const [slot, setSlot] = _.useState(null);
  const [missingSlot, setMissingSlot] = _.useState(false);
  const [place, setPlace] = _.useState(appointment.place ?? '');
  const [meetingTool, setMeetingTool] = _.useState('Google Meet');
  const jobseeker = db.jobseekers.find(person => person.id === counsellingCase.jobseekerId);
  const state = db.counsellors.find(person => person.id === appointment.counsellorId)?.state ?? jobseeker.state;
  const isOpen = counsellingCase.status === 'Open';
  const mayManage = isOpen && appointment.status === 'Scheduled';
  const mayReview = isOpen && isJobseekerCancellation(appointment) && R(counsellor.role, 'appointment', 'U');
  const started = !tr(appointment.at);
  const sharedPlan = counsellingSharedPlan(appointment);
  const status = counsellingAttendance(appointment) ?? appointment.status;
  const now = () => new Date().toISOString();

  function saveAttendance(event) {
    event.preventDefault();
    if (!mayManage || !R(counsellor.role, 'sessionResult', 'C') || !counsellingAttendanceOptions.includes(attendance) ||
        (attendance === 'Attended' ? !sessionNote.trim() : !started)) return;
    mutate(`Recorded attendance on ${counsellingCase.id}: ${attendance}`, counsellingCase.id, state, draft => {
      recordCounsellingAttendance(draft, counsellingCase.id, appointment.id, counsellor,
        attendance, sessionNote.trim(), nextActionPlan.trim(), now());
    });
    onClose();
  }

  function reviewCancellation() {
    if (!mayReview || appointment.cancellationReviewedAt) return;
    mutate(`Reviewed an appointment cancellation on ${counsellingCase.id}`, counsellingCase.id, state,
      draft => reviewCounsellingCancellation(draft, counsellingCase.id, appointment.id, counsellor, now()));
    onClose();
  }

  function reschedule(event) {
    event.preventDefault();
    if (!slot || !tr(slot.at)) return setMissingSlot(true);
    mutate(`Rescheduled an appointment on ${counsellingCase.id}`, counsellingCase.id, state, draft => {
      const current = draft.appointments.find(item => item.id === appointment.id);
      const currentCase = draft.cases.find(item => item.id === counsellingCase.id);
      if (current?.status !== 'Scheduled' || currentCase?.status !== 'Open') return;
      current.at = slot.at;
      current.slotId = slot.slotId;
      if (current.sessionType === 'Face-to-face') current.place = place.trim();
      current.rescheduleRequested = undefined;
      current.reschedulePreferred = undefined;
      current.rescheduleRequestedAt = undefined;
      currentCase.nextSession = slot.at;
      currentCase.history.push({ at: now(), by: counsellor.name, action: `Rescheduled the appointment from ${N(appointment.at, true)} to ${N(slot.at, true)}; the jobseeker was told` });
    });
    onClose();
  }

  function createMeeting(event) {
    event.preventDefault();
    mutate(`Created online meeting on ${counsellingCase.id}`, counsellingCase.id, state, draft => {
      const current = draft.appointments.find(item => item.id === appointment.id);
      const currentCase = draft.cases.find(item => item.id === counsellingCase.id);
      if (current?.status !== 'Scheduled' || currentCase?.status !== 'Open') return;
      current.meetingTool = meetingTool;
      current.meetingLink = br(meetingTool);
      currentCase.history.push({ at: now(), by: counsellor.name, action: `Created a ${meetingTool} meeting; the link was emailed to the jobseeker` });
    });
    onClose();
  }

  const backButton = F.jsx('button', { type: 'button', className: 'btn btn--ghost', onClick: () => setView('menu'), children: 'Back' });
  return F.jsxs(di, {
    open: true, size: view === 'reschedule' ? 'xl' : undefined,
    title: 'Appointment on ' + N(appointment.at, true),
    subtitle: `${appointment.sessionType} · ${status}${appointment.rescheduleRequested ? ` · reschedule requested: “${appointment.rescheduleRequested}”${appointment.reschedulePreferred ? ` · preferred date: ${N(appointment.reschedulePreferred + 'T12:00:00')}` : ''}` : ''}`,
    onClose,
    children: [
      view === 'menu' && F.jsxs(F.Fragment, { children: [
        appointment.sessionNote && F.jsxs('div', { className: 'note', children: [
          F.jsx('strong', { children: 'Session note — Internal · not visible to jobseeker' }),
          F.jsx('p', { children: appointment.sessionNote }),
        ] }),
        sharedPlan && F.jsxs('div', { className: 'note', children: [
          F.jsx('strong', { children: appointment.nextActionPlan ? 'Next action plan — Shared with jobseeker' : 'Session result — Shared with jobseeker' }),
          F.jsx('p', { children: sharedPlan }),
        ] }),
        appointment.sessionType === 'Online' && appointment.meetingLink && F.jsxs('p', { className: 'small', children: [
          `Meeting (${appointment.meetingTool}): `, F.jsx('a', { href: appointment.meetingLink, target: '_blank', rel: 'noreferrer', children: appointment.meetingLink }),
        ] }),
        mayReview && F.jsxs('div', { className: 'note', children: [
          F.jsx('strong', { children: 'Cancellation reason' }),
          F.jsx('p', { children: appointment.cancelReason || 'No reason was recorded.' }),
          appointment.cancellationReviewedAt
            ? F.jsx('p', { className: 'muted small', children: `Reviewed by ${appointment.cancellationReviewedBy} on ${N(appointment.cancellationReviewedAt, true)}` })
            : F.jsx('div', { className: 'form__actions', children: F.jsx('button', {
              type: 'button', className: 'btn btn--primary btn--sm', onClick: reviewCancellation, children: 'Mark as reviewed',
            }) }),
        ] }),
        mayManage && F.jsxs('div', { className: 'menu-grid', children: [
          R(counsellor.role, 'sessionResult', 'C') && F.jsx('button', { type: 'button', className: 'btn btn--primary', onClick: () => setView('attendance'), 'data-autofocus': true, children: 'Record attendance' }),
          R(counsellor.role, 'meetingLink', 'C') && appointment.sessionType === 'Online' && !appointment.meetingLink && F.jsx('button', { type: 'button', className: 'btn btn--ghost', onClick: () => setView('meeting'), children: 'Create online meeting' }),
          R(counsellor.role, 'appointment', 'U') && F.jsx('button', { type: 'button', className: 'btn btn--ghost', onClick: () => setView('reschedule'), children: 'Reschedule' }),
        ] }),
      ] }),
      view === 'attendance' && mayManage && F.jsxs('form', { className: 'form', onSubmit: saveAttendance, children: [
        F.jsx(U, { label: 'Attendance', hint: started
          ? 'The saved outcome appears in the Attendance / status column.'
          : 'DNA can be recorded after the appointment time.', children: F.jsxs('select', {
          value: attendance, onChange: event => setAttendance(event.target.value), required: true, 'data-autofocus': true,
          children: [F.jsx('option', { value: '', children: 'Select attendance' }),
            ...counsellingAttendanceOptions.map(option => F.jsx('option', { disabled: !started && option !== 'Attended', children: option }, option))],
        }) }),
        attendance === 'DNA without notice' && F.jsx('p', { className: 'note note--warn', children:
          `This counts towards the no-show limit (${(counsellingCase.noShows ?? 0) + 1} of ${db.settings.noShowLimit}).` +
          ((counsellingCase.noShows ?? 0) + 1 >= db.settings.noShowLimit ? ' The case will close and upcoming appointments will be cancelled.' : ''),
        }),
        F.jsx(U, { label: 'Session note', hint: 'Internal · not visible to jobseeker', children: F.jsx('textarea', {
          value: sessionNote, onChange: event => setSessionNote(event.target.value), required: attendance === 'Attended', maxLength: 2000, rows: 4,
        }) }),
        F.jsx(U, { label: 'Next action plan', hint: 'Shared with jobseeker', children: F.jsx('textarea', {
          value: nextActionPlan, onChange: event => setNextActionPlan(event.target.value), maxLength: 2000, rows: 3,
        }) }),
        F.jsxs('div', { className: 'form__actions', children: [backButton, F.jsx('button', {
          type: 'submit', className: 'btn btn--primary', disabled: !attendance || (attendance === 'Attended' && !sessionNote.trim()), children: 'Save attendance',
        })] }),
      ] }),
      view === 'reschedule' && mayManage && F.jsxs('form', { className: 'form', onSubmit: reschedule, children: [
        F.jsx(Ko, { ...Qo(db, appointment.counsellorId), state, pick: { value: slot, onChange: value => { setSlot(value); setMissingSlot(false); } },
          children: appointment.sessionType === 'Face-to-face' && F.jsx(U, { label: 'Session place', hint: 'Up to 200 characters.', error: 'Enter where the session takes place.', children: F.jsx('input', {
            type: 'text', required: true, maxLength: 200, value: place, onChange: event => setPlace(event.target.value),
          }) }),
        }),
        F.jsxs('div', { className: 'form__actions form__actions--sticky', children: [
          F.jsx('p', { className: missingSlot ? 'form__choice form__choice--missing' : 'form__choice', role: 'status', children: slot
            ? F.jsxs(F.Fragment, { children: ['New time: ', F.jsx('strong', { children: N(slot.at, true) })] })
            : missingSlot ? 'Choose an open slot or another time first.' : 'No new time chosen yet.' }),
          F.jsx('button', { type: 'button', className: 'btn btn--ghost', onClick: () => { setView('menu'); setSlot(null); setMissingSlot(false); }, children: 'Back' }),
          F.jsx('button', { type: 'submit', className: 'btn btn--primary', children: 'Reschedule and tell the jobseeker' }),
        ] }),
      ] }),
      view === 'meeting' && mayManage && F.jsxs('form', { className: 'form', onSubmit: createMeeting, children: [
        F.jsxs('fieldset', { className: 'radio-row', children: [F.jsx('legend', { className: 'field__label', children: 'Meeting tool' }),
          ...['Google Meet', 'Microsoft Teams'].map(tool => F.jsxs('label', { children: [
            F.jsx('input', { type: 'radio', name: 'tool', checked: meetingTool === tool, onChange: () => setMeetingTool(tool), 'data-autofocus': meetingTool === tool }), ' ', tool,
          ] }, tool)),
        ] }),
        F.jsx('p', { className: 'muted small', children: 'The system generates the link and emails it to the jobseeker.' }),
        F.jsxs('div', { className: 'form__actions', children: [backButton, F.jsx('button', { type: 'submit', className: 'btn btn--primary', children: 'Create meeting' })] }),
      ] }),
    ],
  });
}
