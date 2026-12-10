function createObMonitoringModule({
  React, useStore, getReferrals, readLegacyProgress, getCaseStatus, formatDate,
  can, Stat, Badge, Field, Modal, MatchedVacancies, icons,
}) {
  const { createElement: h, useId, useState } = React;
  const months = [1, 2, 3, 4, 5, 6];
  const monitoringPeriod = months.at(-1);
  const attendanceTarget = 2;
  const maxAttendance = 99;
  const activeStatus = "Active Monitoring";
  const dueStatus = "Assessment Due";
  const assessmentOptions = ["Motivated", "Not Motivated"];
  const recommendationOptions = ["Continue Follow-Up", "Recommend Case Closure"];

  function readProgress(db) {
    return { ...readLegacyProgress(), ...db.obMonitoring };
  }

  function patchProgress(caseId, changes) {
    return (db) => {
      const records = db.obMonitoring ??= {};
      const current = records[caseId] ?? readLegacyProgress()[caseId];
      const patch = typeof changes === "function" ? changes(current) : changes;
      records[caseId] = { ...current, ...patch };
    };
  }

  function monthLabel(month) {
    return `Month ${month}/${monitoringPeriod}${month === monitoringPeriod ? " (Completed)" : ""}`;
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
    return h("tr", { key: item.id },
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
      h("td", null,
        h("strong", null, monthLabel(progress.month)),
        h("div", { className: "ob-monitoring__progress", "aria-hidden": true },
          months.map((month) => h("span", { key: month, "data-filled": month <= progress.month })),
        ),
      ),
      h("td", { className: "ob-monitoring__attendance" }, `${progress.interviews} / ${attendanceTarget}`),
      h("td", { className: "ob-monitoring__attendance" }, `${progress.sessions} / ${attendanceTarget}`),
      h("td", null, statusBadge(getCaseStatus(progress))),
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
    const countByStatus = (label) => referrals.filter(({ id }) => getCaseStatus(progress[id]).label === label).length;
    const query = search.trim().toLocaleLowerCase();
    const visible = referrals.filter((item) => {
      const record = progress[item.id];
      const matchesFilter = filter === "all" || filter === record.month || filter === getCaseStatus(record).label;
      const searchable = [item.name, item.id, item.occupation, item.desiredOccupation, item.ic ?? item.nric];
      return matchesFilter && searchable.join(" ").toLocaleLowerCase().includes(query);
    });

    function save(changes) {
      if (!editing) return;
      mutate(
        `Saved TA monitoring for ${editing.id} (Month ${changes.month}/${monitoringPeriod})`,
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

    const filterButton = (value, label) => h("button", {
      key: value,
      type: "button",
      className: "ob-monitoring__filter",
      "aria-pressed": filter === value,
      onClick: () => setFilter(value),
    }, label);

    const headers = ["Jobseeker", "Referral Date", "Monitoring Month", "Interviews Attended",
      "Employability Sessions", "Case Status", "Action"];

    return h("section", { className: "ob-monitoring", "aria-labelledby": "ob-monitoring-heading" },
      h("header", { className: "ob-monitoring__heading" },
        h("h1", { id: "ob-monitoring-heading" }, "OB Monitoring"),
        h("p", { className: "muted" }, "Case Management Referrals"),
      ),
      h("div", { className: "stats ob-monitoring__stats" },
        h(Stat, { label: "Total Referrals", value: referrals.length, icon: "groups", tone: "blue" }),
        h(Stat, { label: activeStatus, value: countByStatus(activeStatus), icon: "calendar_month", tone: "blue" }),
        h(Stat, { label: dueStatus, value: countByStatus(dueStatus), icon: "assignment_turned_in", tone: "amber" }),
      ),
      h("div", { className: "ob-monitoring__toolbar" },
        h("div", { className: "ob-monitoring__filters", role: "group", "aria-label": "Monitoring month and status" },
          h("span", null, "Monitoring Month"),
          filterButton("all", "All"),
          months.map((month) => filterButton(month, `Month ${month}`)),
          filterButton(dueStatus, dueStatus),
        ),
        h("input", {
          className: "ob-monitoring__search", type: "search", "aria-label": "Search jobseekers",
          placeholder: "Search name, case ID or occupation", maxLength: 150, value: search,
          onChange: (event) => setSearch(event.target.value),
        }),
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
    const [draft, setDraft] = useState(initial);
    const [error, setError] = useState("");
    const readyForAssessment = draft.month === monitoringPeriod;
    const status = getCaseStatus(draft);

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
      onSave({ month, interviews, sessions, assessment, recommendation, justification });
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
        action("Find Jobs", onFindJobs, false, { key: "jobs" }),
        action("Save Monitoring", undefined, true, { key: "save", type: "submit", form: formId }),
      ],
    },
    h("form", { className: "form ob-monitoring__form", id: formId, onSubmit: submit, onChange: () => setError("") },
      h("div", { className: "ob-monitoring__summary" },
        summary("calendar_month", "Monitoring Period", h("strong", null, `${monitoringPeriod} months`)),
        summary("scoreboard", "Monitoring Month",
          h("select", {
            "aria-label": "Monitoring Month", value: draft.month,
            onChange: (event) => {
              const month = Number(event.target.value);
              update(month === monitoringPeriod ? { month } : { month, assessment: "", recommendation: "" });
            },
          }, months.map((month) => h("option", { key: month, value: month }, monthLabel(month)))),
        ),
        summary("assignment_turned_in", "Case Status", statusBadge(status)),
      ),
      h("p", { className: "note ob-monitoring__info", id: `${formId}-assessment` },
        "Assessment and recommendation become available after six months. Any case closure requires a separate decision.",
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

  return { MonitoringPage, readProgress, patchProgress };
}
