const counsellingEvents = [
  'MYFutureJobs Career Fair – Shah Alam (counsellor on duty)',
  'Karnival Kerjaya Selangor',
  'Graduate Job Week – Kuala Lumpur',
];

function canReferCounsellingEvent(counsellingCase, counsellor) {
  return !!counsellingCase && counsellor.role === 'counsellor' &&
    counsellingCase.counsellorId === counsellor.counsellorId &&
    ['Open', 'Closed'].includes(counsellingCase.status) && R(counsellor.role, 'actionPlan', 'C');
}

function saveCounsellingAction(db, caseId, counsellor, actionId, text, eventInvite, at) {
  const currentCase = db.cases.find(item => item.id === caseId);
  const newEventReferral = actionId == null && !!eventInvite;
  if (!currentCase || counsellor.role !== 'counsellor' ||
      currentCase.counsellorId !== counsellor.counsellorId || !text) return false;
  if (newEventReferral ? !canReferCounsellingEvent(currentCase, counsellor)
    : currentCase.status !== 'Open') return false;
  if (!R(counsellor.role, 'actionPlan', actionId == null ? 'C' : 'U')) return false;
  const actions = currentCase.actions;
  if (eventInvite && actions.some(action => action.id !== actionId && action.eventInvite === eventInvite)) return false;
  if (actionId) {
    const action = actions.find(item => item.id === actionId);
    if (!action) return false;
    Object.assign(action, { text, eventInvite: eventInvite || undefined, updatedAt: at });
  } else {
    actions.push({ id: crypto.randomUUID(), text, status: 'To do', eventInvite: eventInvite || undefined, createdAt: at });
  }
  currentCase.history.push({ at, by: counsellor.name, action: eventInvite
    ? `${actionId ? 'Updated' : 'Added'} an event referral in the shared action plan: ${eventInvite}`
    : `${actionId ? 'Updated' : 'Added'} a shared action: ${text}` });
  return true;
}

function CounsellingActionDialog({ c: counsellingCase, actionId, referToEvent = false, onClose }) {
  const counsellor = L();
  const { db, mutate } = I();
  const action = counsellingCase.actions.find(item => item.id === actionId);
  const [text, setText] = _.useState(action?.text ?? '');
  const [eventInvite, setEventInvite] = _.useState(action?.eventInvite ?? '');
  const state = db.counsellors.find(person => person.id === counsellingCase.counsellorId)?.state;
  const today = $n(new Date());
  const upcomingEvents = db.events.filter(event => event.date >= today && event.status !== 'Cancelled').map(event => event.name);
  const events = [...new Set([...upcomingEvents, ...counsellingEvents, action?.eventInvite].filter(Boolean))];
  const alreadyReferred = eventInvite && counsellingCase.actions.some(item => item.id !== actionId && item.eventInvite === eventInvite);
  const description = text.trim() || (referToEvent && eventInvite ? `Attend ${eventInvite}` : '');
  const canSave = description && (!referToEvent || eventInvite) && !alreadyReferred;

  function save(event) {
    event.preventDefault();
    if (!canSave) return;
    mutate(`${referToEvent ? 'Referred to an event' : actionId ? 'Updated a shared action' : 'Added a shared action'} on ${counsellingCase.id}`,
      counsellingCase.id, state, draft => {
        saveCounsellingAction(draft, counsellingCase.id, counsellor, actionId, description, eventInvite, new Date().toISOString());
      });
    onClose();
  }

  const details = F.jsx(U, { label: referToEvent ? 'Message (optional)' : 'Action', hint: 'Shared with jobseeker', children: F.jsx('textarea', {
    required: !referToEvent, maxLength: 500, rows: 3, value: text, onChange: event => setText(event.target.value), 'data-autofocus': !referToEvent,
  }) });
  const picker = F.jsx(U, { label: referToEvent ? 'Event' : 'Event invitation (optional)',
    hint: 'The event appears in the jobseeker’s action plan.', children: F.jsxs('select', {
      value: eventInvite, required: referToEvent, 'data-autofocus': referToEvent, onChange: event => setEventInvite(event.target.value), children: [
        F.jsx('option', { value: '', children: referToEvent ? 'Select an event' : 'None' }),
        ...events.map(name => F.jsx('option', { children: name }, name)),
      ],
    }),
  });
  return F.jsx(di, { open: true, title: referToEvent ? 'Refer to event' : actionId ? 'Edit action' : 'Add action',
    subtitle: 'Next action plan — Shared with jobseeker', onClose, children: F.jsxs('form', { className: 'form', onSubmit: save, children: [
      ...(referToEvent ? [picker, details] : [details, picker]),
      alreadyReferred && F.jsx('p', { className: 'note note--warn', role: 'status', children: 'This event is already in the jobseeker’s action plan.' }),
      F.jsxs('div', { className: 'form__actions', children: [
        F.jsx('button', { type: 'button', className: 'btn btn--ghost', onClick: onClose, children: 'Cancel' }),
        F.jsx('button', { type: 'submit', className: 'btn btn--primary', disabled: !canSave, children: referToEvent ? 'Refer to event' : 'Save' }),
      ] }),
    ] }),
  });
}
