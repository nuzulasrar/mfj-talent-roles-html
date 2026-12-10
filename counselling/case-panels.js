function CounsellingAppointments({ appointments, role, isOpen, onOpen, onSetNext }) {
  const isCounsellor = role === 'counsellor';
  return F.jsx(B, {
    title: 'Appointments and session results',
    res: 'appointment',
    actions: isCounsellor && isOpen && R(role, 'nextSession', 'U') && F.jsx('button', {
      type: 'button', className: 'btn btn--primary btn--sm', onClick: onSetNext, children: 'Set next session',
    }),
    children: F.jsx(W, {
      caption: 'Appointments',
      rows: appointments,
      rowKey: appointment => appointment.id,
      onOpen: isCounsellor ? appointment => onOpen(appointment.id) : undefined,
      openLabel: appointment => `Open the appointment on ${N(appointment.at, true)}`,
      columns: [
        {
          key: 'at', header: 'Date and time', value: appointment => appointment.at,
          render: appointment => F.jsxs('span', { className: 'cell-2', children: [
            F.jsx('span', { children: N(appointment.at, true) }),
            appointment.status === 'Scheduled' && appointment.rescheduleRequested &&
              F.jsx(z, { tone: 'amber', children: 'Reschedule requested' }),
            isCounsellor && isOpen && isJobseekerCancellation(appointment) && F.jsx(z, {
              tone: appointment.cancellationReviewedAt ? 'green' : 'amber',
              children: appointment.cancellationReviewedAt ? 'Cancellation reviewed' : 'Cancellation to review',
            }),
          ] }),
        },
        { key: 'type', header: 'Session', value: appointment => appointment.sessionType },
        {
          key: 'where', header: 'Place or link', sortable: false, value: () => '',
          render: appointment => appointment.sessionType === 'Face-to-face'
            ? appointment.place ?? '—'
            : F.jsx('span', { className: 'muted small', children: appointment.meetingTool ?? 'No meeting yet' }),
        },
        {
          key: 'status', header: 'Attendance / status', value: appointment => counsellingAttendance(appointment) ?? appointment.status,
          render: appointment => F.jsxs(z, {
            tone: counsellingAttendance(appointment) === 'DNA with earlier notice' ? 'amber' : $r(appointment.status),
            children: [counsellingAttendance(appointment) ?? appointment.status,
              appointment.cancelledBy ? ` by ${appointment.cancelledBy.toLowerCase()}` : ''],
          }),
        },
        ...(isCounsellor ? [{
          key: 'session-note', header: 'Session note · Internal', sortable: false, value: () => '',
          render: appointment => F.jsx('span', { className: 'clamp-2', children: appointment.sessionNote || '—' }),
        }] : []),
        {
          key: 'result', header: 'Next action plan · Shared', sortable: false, value: () => '',
          render: appointment => F.jsx('span', { className: 'clamp-2', children: counsellingSharedPlan(appointment) || '—' }),
        },
      ],
    }),
  });
}

function CounsellingActionPlan({ actions, role, isOpen, onEdit }) {
  const canManage = role === 'counsellor' && isOpen;
  return F.jsx(B, {
    title: 'Next action plan',
    res: 'actionPlan',
    actions: canManage && R(role, 'actionPlan', 'C') && F.jsx('button', {
      type: 'button', className: 'btn btn--ghost btn--sm', onClick: () => onEdit({}), children: 'Add action',
    }),
    children: F.jsx(W, {
      caption: 'Next action plan — Shared with jobseeker',
      rows: actions, rowKey: action => action.id, empty: 'No action yet.',
      onOpen: canManage && R(role, 'actionPlan', 'U') ? action => onEdit({ id: action.id }) : undefined,
      openLabel: action => `Edit action: ${action.text}`,
      columns: [
        {
          key: 'text', header: 'Action', value: action => action.text,
          render: action => F.jsxs('span', { className: 'cell-2', children: [
            F.jsx('span', { children: action.text }),
            action.eventInvite && F.jsx('span', { className: 'muted small', children: `Event invitation: ${action.eventInvite}` }),
          ] }),
        },
        {
          key: 'status', header: 'Status (updated by the jobseeker)', value: action => action.status,
          render: action => F.jsx(z, { tone: $r(action.status), children: action.status }),
        },
        { key: 'upd', header: 'Last update', value: action => action.updatedAt ?? action.createdAt,
          render: action => N(action.updatedAt ?? action.createdAt) },
      ],
    }),
  });
}
