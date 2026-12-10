function createObMonitoringModule({
  React, useStore, getReferrals, readLegacyProgress, formatDate,
  can, Stat, Badge, Field, Modal, MatchedVacancies, icons,
}) {
  const { createElement: h, useId, useState } = React;
  const stages = {
    IM: { title: "Initial Monitoring", length: 6, range: "Month 1 – Month 6" },
    E1: { title: "Extension 1", length: 3, range: "E1-M1 – E1-M3" },
    E2: { title: "Extension 2", length: 3, range: "E2-M1 – E2-M3" },
  };
  const stageOf = (record) => Object.hasOwn(stages, record?.stage) ? record.stage : "IM";
  const periodOf = (record) => stages[stageOf(record)].length;
  const monthsIn = (record) => Array.from({ length: periodOf(record) }, (_, index) => index + 1);
  const filterKey = (stage, month) => stage === "IM" ? `Month ${month}` : `${stage}-M${month}`;
  const attendanceTarget = 2;
  const maxAttendance = 99;
  const activeStatus = "Active Monitoring";
  const extendedStatus = "Extended Monitoring";
  const dueStatus = "Assessment Due";
  const assessmentOptions = ["Motivated", "Not Motivated"];
  const recommendationOptions = ["Continue Follow-Up", "Recommend Case Closure"];

  function normalize(record) {
    const stage = stageOf(record);
    const month = Number(record?.month);
    return { ...record, stage, month: Math.max(1, Math.min(stages[stage].length, Number.isInteger(month) ? month : 1)) };
  }

  function readProgress(db) {
    const records = { ...readLegacyProgress(), ...db.obMonitoring };
    return Object.fromEntries(Object.entries(records).map(([id, record]) => [id, normalize(record)]));
  }

  function caseStatus(record) {
    if (record?.recommendation === "Recommend Case Closure") return { label: "Closure Recommended", tone: "green" };
    if (record?.recommendation === "Continue Follow-Up") return { label: "Follow-Up Continued", tone: "blue" };
    if (record?.month >= periodOf(record)) return { label: dueStatus, tone: "amber" };
    return stageOf(record) === "IM" ? { label: activeStatus, tone: "blue" } : { label: extendedStatus, tone: "purple" };
  }

  function patchProgress(caseId, changes) {
    return (db) => {
      const records = db.obMonitoring ??= {};
      const current = records[caseId] ?? readLegacyProgress()[caseId];
      const patch = typeof changes === "function" ? changes(current) : changes;
      records[caseId] = normalize({ ...current, ...patch });
    };
  }

  function monthLabel(record) {
    return `Month ${record.month}/${periodOf(record)}`;
  }

  function stageBadge(stage) {
    return h("span", { className: "ob-monitoring__stage", "data-stage": stage, title: stages[stage].title }, stage);
  }

  function keyNotes() {
    return h("aside", { className: "ob-monitoring__strip ob-monitoring__notes", "aria-label": "Key notes" },
      h("strong", null, "Key Notes:"),
      ...Object.entries(stages).map(([code, stage]) => h("span", { key: code }, `${code} = ${stage.title} (${stage.range}).`)),
      h("span", null, "Assessment is due at the end of each stage (IM, E1 or E2)."),
    );
  }

  function statusBadge(status) {
    return h(Badge, {
      tone: status.label === activeStatus ? "blue" : status.tone,
    }, status.label);
  }

  function action(label, onClick, primary = false, props = {}) {
    return h("button", {
      type: "button",
      className: `btn btn--${primary ? "primary" : "ghost"} btn--sm`,
      onClick,
      ...props,
    }, label);
  }

  function caseRow(item, progress, onEdit, onFindJobs) {
    const initials = item.name.split(" ").slice(0, 2).map((part) => part[0]).join("");
    const stage = stageOf(progress);
    const status = caseStatus(progress);
    return h("tr", { key: item.id, "data-due": status.label === dueStatus },
      h("th", { scope: "row" },
        h("div", { className: "ob-monitoring__jobseeker" },
          h("span", { className: "ob-monitoring__avatar", "aria-hidden": true }, initials),
          h("span", null,
            h("strong", null, item.name),
            h("small", { className: "muted" }, item.desiredOccupation || item.occupation),
          ),
        ),
      ),
      h("td", null, h("time", { dateTime: item.receivedOn }, formatDate(item.receivedOn))),
      h("td", null, stageBadge(stage)),
      h("td", null,
        h("strong", null, monthLabel(progress)),
        h("div", { className: "ob-monitoring__progress", "aria-hidden": true, "data-stage": stage },
          monthsIn(progress).map((month) => h("span", { key: month, "data-filled": month <= progress.month })),
        ),
      ),
      h("td", { className: "ob-monitoring__attendance" }, `${progress.interviews} / ${attendanceTarget}`),
      h("td", { className: "ob-monitoring__attendance" }, `${progress.sessions} / ${attendanceTarget}`),
      h("td", null, statusBadge(status)),
      h("td", null,
        h("div", { className: "ob-monitoring__actions" },
          onEdit && action("Update Monitoring", onEdit, false, { "aria-label": `Update Monitoring for ${item.name}` }),
          action("Find Jobs", onFindJobs, true, { "aria-label": `Find Jobs for ${item.name}` }),
        ),
      ),
    );
  }

  function MonitoringPage() {
    const { db, user, mutate } = useStore();
    const [filter, setFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [editingId, setEditingId] = useState(null);
    const [vacanciesId, setVacanciesId] = useState(null);
    const [message, setMessage] = useState("");

    const canUpdate = can(user.role, "obMonitoring", "U");
    const progress = readProgress(db);
    const referrals = getReferrals(db, user).sort((first, second) => second.receivedOn.localeCompare(first.receivedOn));
    const editing = canUpdate ? referrals.find(({ id }) => id === editingId) : null;
    const finding = referrals.find(({ id }) => id === vacanciesId);
    const countByStatus = (label) => referrals.filter(({ id }) => caseStatus(progress[id]).label === label).length;
    const query = search.trim().toLocaleLowerCase();
    const visible = referrals.filter((item) => {
      const record = progress[item.id];
      const matchesFilter = filter === "all" || filter === filterKey(stageOf(record), record.month) || filter === caseStatus(record).label;
      const searchable = [item.name, item.id, item.occupation, item.desiredOccupation, item.ic ?? item.nric];
      return matchesFilter && searchable.join(" ").toLocaleLowerCase().includes(query);
    });

    function save(changes) {
      if (!editing) return;
      mutate(
        `Saved TA monitoring for ${editing.id} (${stageOf(changes)} · ${monthLabel(changes)})`,
        editing.id, editing.state, patchProgress(editing.id, changes),
      );
      setMessage(`Monitoring saved for ${editing.name}.`);
      setEditingId(null);
    }

    function recommendVacancy(vacancyId) {
      if (!finding || progress[finding.id].recommended?.includes(vacancyId)) return;
      mutate(
        `Recommended vacancy ${vacancyId} for ${finding.id}`,
        finding.id, finding.state,
        patchProgress(finding.id, (record) => ({
          recommended: [...new Set([...(record.recommended ?? []), vacancyId])],
        })),
      );
    }

    const filterButton = (value, label, group) => h("button", {
      key: value,
      type: "button",
      className: "ob-monitoring__filter",
      "data-stage": group,
      "aria-pressed": filter === value,
      onClick: () => setFilter(value),
    }, label);

    const headers = ["Jobseeker", "Referral Date", "Stage", "Monitoring Month", "Interviews Attended",
      "Employability Sessions", "Case Status", "Action"];

    return h("section", { className: "ob-monitoring", "aria-labelledby": "ob-monitoring-heading" },
      h("header", { className: "ob-monitoring__heading" },
        h("h1", { id: "ob-monitoring-heading" }, "OB Monitoring"),
        h("p", { className: "muted" }, "Case Management Referrals"),
      ),
      h("div", { className: "stats ob-monitoring__stats" },
        h(Stat, { label: "Total Referrals", value: referrals.length, icon: "groups", tone: "blue" }),
        h(Stat, { label: activeStatus, value: countByStatus(activeStatus), icon: "calendar_month", tone: "blue" }),
        h(Stat, { label: extendedStatus, value: countByStatus(extendedStatus), icon: "autorenew", tone: "purple" }),
        h(Stat, { label: dueStatus, value: countByStatus(dueStatus), icon: "assignment_turned_in", tone: "amber" }),
      ),
      h("div", { className: "ob-monitoring__toolbar" },
        h("div", { className: "ob-monitoring__filters", role: "group", "aria-label": "Monitoring month and status" },
          filterButton("all", "All"),
          ...Object.keys(stages).flatMap((stage) => monthsIn({ stage }).map((month) => {
            const label = filterKey(stage, month);
            return filterButton(label, label, stage);
          })),
          filterButton(dueStatus, dueStatus, "due"),
        ),
        h("input", {
          className: "ob-monitoring__search", type: "search", "aria-label": "Search jobseekers",
          placeholder: "Search name, case ID or occupation", maxLength: 150, value: search,
          onChange: (event) => setSearch(event.target.value),
        }),
      ),
      h("aside", { className: "ob-monitoring__strip", "aria-label": "Filter legend" },
        h("strong", null, "Filter Legend:"),
        ...Object.entries(stages).map(([stage, detail]) =>
          h("span", { key: stage }, stageBadge(stage), ` = ${detail.title} (${detail.range})`)),
      ),
      h("div", { role: "status" }, message && h("p", { className: "note note--ok" }, message)),
      h("div", { className: "table-wrap ob-monitoring__table", tabIndex: 0, role: "region", "aria-label": "Monitoring results" },
        h("table", { className: "table" },
          h("caption", { className: "visually-hidden" }, "OB Public case monitoring"),
          h("thead", null, h("tr", null, headers.map((label) => h("th", { key: label, scope: "col" }, label)))),
          h("tbody", null,
            visible.length ? visible.map((item) => caseRow(
              item, progress[item.id],
              canUpdate ? () => { setMessage(""); setEditingId(item.id); } : null,
              () => setVacanciesId(item.id),
            )) : h("tr", null, h("td", { colSpan: headers.length, className: "muted" },
              referrals.length ? "No referrals match these filters." : "No Case Management referrals in your scope.",
            )),
          ),
        ),
      ),
      keyNotes(),
      editing && h(MonitoringForm, {
        key: editing.id, item: editing, initial: progress[editing.id], onSave: save,
        onClose: () => setEditingId(null), onFindJobs: () => setVacanciesId(editing.id),
      }),
      finding && h(MatchedVacancies, {
        key: finding.id, item: finding, recommended: progress[finding.id].recommended ?? [],
        onRecommend: recommendVacancy, onClose: () => setVacanciesId(null),
      }),
    );
  }

  function MonitoringForm({ item, initial, onSave, onClose, onFindJobs }) {
    const formId = useId();
    const [draft, setDraft] = useState(() => normalize(initial));
    const [error, setError] = useState("");
    const stage = stageOf(draft);
    const monitoringPeriod = periodOf(draft);
    const readyForAssessment = draft.month === monitoringPeriod;
    const status = caseStatus(draft);

    function update(values) {
      setDraft((current) => ({ ...current, ...values }));
      setError("");
    }

    function submit(event) {
      event.preventDefault();
      const { month, assessment, recommendation } = draft;
      const interviews = Number(draft.interviews);
      const sessions = Number(draft.sessions);
      const justification = draft.justification.trim();
      const validAttendance = (count) => Number.isInteger(count) && count >= 0 && count <= maxAttendance;
      if (!validAttendance(interviews) || !validAttendance(sessions)) {
        setError(`Enter whole attendance counts between 0 and ${maxAttendance}.`);
        return;
      }
      if (Boolean(assessment) !== Boolean(recommendation)) {
        setError("Select both an assessment and a recommendation, or leave both pending.");
        return;
      }
      if (!justification) {
        setError("Enter supporting evidence before saving.");
        return;
      }
      onSave({ stage, month, interviews, sessions, assessment, recommendation, justification });
    }

    function summary(icon, label, value) {
      return h("div", { className: "ob-monitoring__summary-item" },
        h("span", {
          className: "ob-monitoring__summary-icon",
          "aria-hidden": true,
          dangerouslySetInnerHTML: { __html: icons[icon] },
        }),
        h("div", null, h("span", { className: "field__label" }, label), value),
      );
    }

    function attendanceField(key, label, autofocus) {
      return h(Field, { label },
        h("input", {
          type: "number", min: 0, max: maxAttendance, step: 1, required: true,
          value: draft[key], "data-autofocus": autofocus,
          onChange: (event) => update({ [key]: event.target.value }),
        }),
      );
    }

    function decisionField(key, label, pending, options) {
      return h(Field, { label },
        h("select", {
          disabled: !readyForAssessment, value: readyForAssessment ? draft[key] : "",
          "aria-describedby": `${formId}-assessment`,
          onChange: (event) => update({ [key]: event.target.value }),
        },
        h("option", { value: "" }, pending),
        options.map((option) => h("option", { key: option }, option))),
      );
    }

    return h(Modal, {
      open: true, wide: true, title: `Update Monitoring — ${item.name}`,
      subtitle: `${item.id}, OB Public`, onClose,
      footer: [
        action("Cancel", onClose, false, { key: "cancel" }),
        onFindJobs && action("Find Jobs", onFindJobs, false, { key: "jobs" }),
        action("Save Monitoring", undefined, true, { key: "save", type: "submit", form: formId }),
      ],
    },
    h("form", { className: "form ob-monitoring__form", id: formId, onSubmit: submit, onChange: () => setError("") },
      h("div", { className: "ob-monitoring__summary" },
        summary("calendar_month", "Monitoring Stage", h("select", {
          "aria-label": "Monitoring Stage", value: stage,
          onChange: (event) => update({ stage: event.target.value, month: 1, assessment: "", recommendation: "" }),
        }, Object.entries(stages).map(([code, detail]) =>
          h("option", { key: code, value: code }, `${detail.title} (${detail.length} months)`)))),
        summary("scoreboard", "Monitoring Month",
          h("select", {
            "aria-label": "Monitoring Month", value: draft.month,
            onChange: (event) => {
              const month = Number(event.target.value);
              update(month === monitoringPeriod ? { month } : { month, assessment: "", recommendation: "" });
            },
          }, monthsIn(draft).map((month) => h("option", { key: month, value: month }, monthLabel({ stage, month })))),
        ),
        summary("assignment_turned_in", "Case Status", statusBadge(status)),
      ),
      h("p", { className: "note ob-monitoring__info", id: `${formId}-assessment` },
        "Assessment and recommendation become available in the final month of the current stage. Case closure requires a separate decision.",
      ),
      h("div", { className: "grid-2 ob-monitoring__form-grid" },
        attendanceField("interviews", "Verified Job Interviews Attended *", true),
        attendanceField("sessions", "Verified Employability Sessions Attended *"),
        decisionField("assessment", "Talent Officer Motivation Assessment", "Pending — no assessment", assessmentOptions),
        decisionField("recommendation", "Officer Recommendation", "Pending — no recommendation", recommendationOptions),
      ),
      h(Field, { label: "Officer Justification / Supporting Evidence *" },
        h("textarea", {
          required: true, rows: 3, value: draft.justification,
          placeholder: "Record verified attendance, barriers, contact attempts and reasons for assessment.",
          onChange: (event) => update({ justification: event.target.value }),
        }),
      ),
      h("label", { className: "check-line ob-monitoring__confirmation" },
        h("input", { type: "checkbox", required: true }),
        h("span", null, "I confirm these counts are based on verified records and I made any motivation assessment myself."),
      ),
      error && h("p", { className: "note note--err", role: "alert" }, error),
    ));
  }

  return { MonitoringPage, MonitoringForm, readProgress, patchProgress, caseStatus, periodOf, monthLabel, stageOf };
}
