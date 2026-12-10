const obMonitoringMockReferrals = [
  {
    number: 8, taId: "u1", state: "Selangor", name: "Ahmad Hakimi (Sample)", receivedOn: "2026-12-01",
    occupation: "Information Technology", desiredOccupation: "IT Support Executive",
    month: 1, interviews: 0, sessions: 0, company: "Northline Systems", salary: "RM2,700 – RM3,400",
  },
  {
    number: 9, taId: "u1", state: "Selangor", name: "Mei Xin Lim (Sample)", receivedOn: "2026-12-04",
    occupation: "Logistics", desiredOccupation: "Inventory Coordinator",
    month: 1, interviews: 0, sessions: 1, company: "Meranti Logistics", salary: "RM2,500 – RM3,300",
  },
  {
    number: 10, taId: "u1", state: "Selangor", name: "Nur Aisyah (Sample)", receivedOn: "2026-11-01",
    occupation: "Administration", desiredOccupation: "Administrative Executive",
    month: 2, interviews: 1, sessions: 0, company: "Awan Office Services", salary: "RM2,400 – RM3,200",
  },
  {
    number: 11, taId: "u1", state: "Selangor", name: "Muhammad Amir (Sample)", receivedOn: "2026-10-01",
    occupation: "Manufacturing", desiredOccupation: "Maintenance Technician",
    month: 3, interviews: 1, sessions: 1, company: "Teras Precision", salary: "RM2,800 – RM3,600",
  },
  {
    number: 12, taId: "u1", state: "Selangor", name: "Kavitha Nair (Sample)", receivedOn: "2026-09-08",
    occupation: "Healthcare", desiredOccupation: "Medical Laboratory Technologist",
    month: 4, interviews: 2, sessions: 1, company: "Vista Diagnostics", salary: "RM3,000 – RM4,000",
  },
  {
    number: 13, taId: "u1", state: "Selangor", name: "Siti Farhana (Sample)", receivedOn: "2026-08-01",
    occupation: "Finance", desiredOccupation: "Accounts Executive",
    month: 5, interviews: 2, sessions: 1, company: "Bayu Shared Services", salary: "RM3,100 – RM4,200",
  },
  {
    number: 14, taId: "u1", state: "Selangor", name: "Harith Zain (Sample)", receivedOn: "2026-08-12",
    occupation: "Customer Service", desiredOccupation: "Customer Service Associate",
    month: 5, interviews: 1, sessions: 2, company: "Jalur Services", salary: "RM2,600 – RM3,400",
  },
  {
    number: 15, taId: "u1", state: "Selangor", name: "Daniel Lee (Sample)", receivedOn: "2026-07-01",
    occupation: "Information Technology", desiredOccupation: "Software Developer",
    month: 6, interviews: 2, sessions: 2, company: "Nadi Digital", salary: "RM3,800 – RM5,000",
  },
  {
    number: 16, taId: "u2", state: "Kuala Lumpur", name: "Nadia Rahman (Sample)", receivedOn: "2026-12-03",
    occupation: "Marketing", desiredOccupation: "Digital Marketing Executive",
    month: 1, interviews: 0, sessions: 0, company: "Sora Creative", salary: "RM3,000 – RM4,000",
  },
  {
    number: 17, taId: "u2", state: "Pulau Pinang", name: "Jason Tan (Sample)", receivedOn: "2026-09-10",
    occupation: "Electronics", desiredOccupation: "Quality Assurance Engineer",
    month: 4, interviews: 1, sessions: 2, company: "Selat Microelectronics", salary: "RM3,600 – RM4,800",
  },
  {
    number: 18, taId: "u2", state: "Sarawak", name: "Melissa Ting (Sample)", receivedOn: "2026-07-06",
    occupation: "Hospitality", desiredOccupation: "Guest Services Executive",
    month: 6, interviews: 1, sessions: 2, company: "Kenyalang Hospitality", salary: "RM2,600 – RM3,500",
  },
  {
    number: 19, taId: "u4", state: "Johor", name: "Ravi Kumar (Sample)", receivedOn: "2026-11-09",
    occupation: "Construction", desiredOccupation: "Site Safety Assistant",
    month: 2, interviews: 0, sessions: 1, company: "Selatan BuildWorks", salary: "RM2,800 – RM3,600",
  },
  {
    number: 20, taId: "u4", state: "Johor", name: "Izzati Rosli (Sample)", receivedOn: "2026-08-06",
    occupation: "Logistics", desiredOccupation: "Transport Coordinator",
    month: 5, interviews: 2, sessions: 2, company: "Sentosa Freight", salary: "RM2,900 – RM3,800",
  },
];

function createObMonitoringMockReferrals(formatDate) {
  return obMonitoringMockReferrals.map((fixture) => {
    const {
      number, taId, state, name, receivedOn, occupation, desiredOccupation,
      month, interviews, sessions, company, salary,
    } = fixture;
    return {
      id: `CM-2027-${String(number).padStart(3, "0")}`,
      taId,
      state,
      name,
      receivedOn,
      occupation,
      desiredOccupation,
      eisInterviews: 6,
      defaultMonth: month,
      defaultInterviews: interviews,
      defaultSessions: sessions,
      snapshot: {
        profilePct: 90,
        resumeUpdated: formatDate(receivedOn),
        apps: month + 1,
        interviewActivity: interviews + 1,
        trainingViewed: sessions + 1,
        lastActive: "This week",
      },
      matchedVacancies: [{
        id: `cm-ob-mock-${number}`,
        title: desiredOccupation,
        company,
        salary,
        matchScore: 90,
        matchReason: "Occupation and location matched",
      }],
    };
  });
}
