const counsellingFinalOutcomes = [
  'Career Objective Established',
  'Improved Job Readiness',
  'Able to Proceed Independently',
  'Employment Secured',
  'Jobseeker Withdrawn',
  'Unable to Contact',
  'Did Not Attend Without Notice',
];
const noShowFinalOutcome = counsellingFinalOutcomes[6];

function closeCounsellingCaseWithOutcome(db, caseId, actor, outcome, notes, at, automatic = false) {
  const record = db.cases.find(item => item.id === caseId);
  if (record?.status !== 'Open' || !counsellingFinalOutcomes.includes(outcome)) return false;
  if (automatic) {
    if (outcome !== noShowFinalOutcome || record.noShows < db.settings.noShowLimit) return false;
  } else if (actor.role !== 'counsellor' || actor.counsellorId !== record.counsellorId ||
      !R(actor.role, 'counsellingCase', 'U')) return false;
  xr(db, caseId, outcome, automatic ? 'System' : actor.name, at);
  record.finalOutcome = outcome;
  if (notes) record.closingNotes = notes;
  return true;
}

function CounsellingCloseCaseDialog({ c: record, onClose }) {
  const actor = L();
  const { db, mutate } = I();
  const [outcome, setOutcome] = _.useState('');
  const [notes, setNotes] = _.useState('');
  const [confirm, setConfirm] = _.useState(false);
  const state = db.counsellors.find(item => item.id === record.counsellorId)?.state;
  const scheduled = Sr(db, record.id).length;
  const valid = counsellingFinalOutcomes.includes(outcome);

  function save() {
    if (!valid) return;
    mutate('Closed case ' + record.id, record.id, state, draft => {
      closeCounsellingCaseWithOutcome(draft, record.id, actor, outcome, notes.trim(), new Date().toISOString());
    });
    onClose();
  }

  return F.jsxs(F.Fragment, { children: [
    F.jsx(di, { open: !confirm, title: 'Close case', onClose,
      subtitle: 'Final outcome is mandatory. Only the assigned counsellor can close the case.',
      children: F.jsxs('form', { className: 'form', onSubmit: event => { event.preventDefault(); if (valid) setConfirm(true); }, children: [
        F.jsx(U, { label: 'Final outcome', hint: 'SRS-CO-003 closed-case outcomes.', error: 'Select a final outcome.',
          children: F.jsxs('select', { required: true, value: outcome, 'data-autofocus': true,
            onChange: event => setOutcome(event.target.value), children: [
              F.jsx('option', { value: '', disabled: true, children: 'Select a final outcome' }),
              ...counsellingFinalOutcomes.map(option => F.jsx('option', { value: option, children: option }, option)),
            ] }) }),
        F.jsx(U, { label: 'Closing notes (optional)', hint: 'Internal. Up to 300 characters.',
          children: F.jsx('textarea', { rows: 3, maxLength: 300, value: notes,
            onChange: event => setNotes(event.target.value) }) }),
        scheduled > 0 && F.jsx('p', { className: 'note note--warn', children:
          scheduled + ' scheduled appointment(s) will be cancelled and their slots freed. These do not count as the jobseeker’s cancellations.' }),
        F.jsxs('div', { className: 'form__actions', children: [
          F.jsx('button', { type: 'button', className: 'btn btn--ghost', onClick: onClose, children: 'Cancel' }),
          F.jsx('button', { type: 'submit', className: 'btn btn--danger', disabled: !valid, children: 'Close case' }),
        ] }),
      ] }) }),
    F.jsx(fi, { open: confirm, danger: true, title: 'Close ' + record.id + '?',
      message: F.jsxs('div', { children: [
        F.jsxs('p', { children: ['Final outcome: ', F.jsx('strong', { children: outcome })] }),
        F.jsx('p', { children: 'The case cannot be reopened. The jobseeker can book again later and leave an optional review.' }),
      ] }), confirmLabel: 'Close case', onConfirm: save, onClose: () => setConfirm(false) }),
  ] });
}

function CounsellingFinalOutcome({ record }) {
  const actor = L();
  if (record.status !== 'Closed' || !record.finalOutcome) return null;
  const canReadNotes = actor.role === 'counsellor' && actor.counsellorId === record.counsellorId;
  return F.jsxs(B, { title: 'Final outcome', res: 'counsellingCase', children: [
    F.jsx('p', { children: record.finalOutcome }),
    canReadNotes && record.closingNotes && F.jsxs('p', {
      children: [F.jsx('strong', { children: 'Closing notes (internal): ' }), record.closingNotes],
    }),
  ] });
}
