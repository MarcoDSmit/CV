"use strict";

const { updated, projects, updates } = projectProgress;
const dayMs = 86400000;
const dateFormat = new Intl.DateTimeFormat("en-IE", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
});
const weekFormat = new Intl.DateTimeFormat("en-IE", {
  day: "numeric", month: "short", timeZone: "UTC"
});
const statusLabels = {
  complete: "Complete", active: "In progress", planned: "Planned", recorded: "Recorded"
};
const byId = (id) => document.getElementById(id);
const timestamp = (date) => Date.parse(date + "T00:00:00Z");
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
function dateLabel(date) {
  return date.length === 4 ? date : dateFormat.format(timestamp(date));
}
function timeElement(date) {
  const node = element("time", dateLabel(date));
  node.dateTime = date;
  return node;
}
function link(text, href) {
  const node = element("a", text);
  node.href = href;
  return node;
}
const currentDate = timestamp(updated);
const monday = currentDate - ((new Date(currentDate).getUTCDay() + 6) % 7) * dayMs;
const weeks = Array.from({ length: 6 }, (_, index) => monday - (5 - index) * 7 * dayMs);

function renderTimeline(visible) {
  const table = byId("timeline");
  table.replaceChildren();
  const header = table.createTHead().insertRow();
  const projectHeading = element("th", "Project");
  projectHeading.scope = "col";
  header.append(projectHeading);
  weeks.forEach((start, index) => {
    const cell = element("th", "Week of " + weekFormat.format(start), index === 5 ? "current" : "");
    cell.scope = "col";
    header.append(cell);
  });

  const body = table.createTBody();
  for (const project of visible) {
    const row = body.insertRow();
    const name = element("th");
    name.scope = "row";
    name.append(link(project.name, "#" + project.id), element("span", project.status, "row-status"));
    row.append(name);
    weeks.forEach((start, index) => {
      const cell = row.insertCell();
      if (index === 5) cell.className = "current";
      for (const [phase, label, , date] of project.milestones) {
        if (date?.length !== 10 || timestamp(date) < start || timestamp(date) >= start + 7 * dayMs) continue;
        const marker = link(phase, "#" + project.id);
        marker.className = "marker";
        marker.title = label;
        marker.setAttribute("aria-label", project.name + ", " + phase + ", " + dateLabel(date) + ". " + label);
        cell.append(marker);
      }
      if (index === 5) {
        const active = project.milestones.filter((entry) => entry[2] === "active");
        const next = project.milestones.find((entry) => entry[2] === "planned");
        for (const [phase, label, status] of active.length ? active : next ? [next] : []) {
          const marker = link(phase + (status === "active" ? " · in progress" : " · next"), "#" + project.id);
          marker.className = "marker marker-current";
          marker.title = label;
          cell.append(marker);
        }
      }
    });
  }
}

function renderProjects(visible) {
  const container = byId("projects");
  container.replaceChildren();
  for (const project of visible) {
    const details = element("details");
    details.id = project.id;
    const summary = element("summary");
    summary.append(element("span", project.name), element("span", project.status, "row-status"));
    const body = element("div", null, "details-body");
    const next = element("p");
    next.append(element("strong", "Next milestone"), " · " + project.next);
    const milestones = element("ul", null, "milestones");
    for (const [phase, label, status, date, source] of project.milestones) {
      const item = element("li");
      item.append(element("strong", phase), " · ", element("span", statusLabels[status], "state state-" + status));
      if (date) item.append(" · ", timeElement(date));
      if (!date && (status === "complete" || status === "recorded")) item.append(" · Date unconfirmed");
      item.append(" — " + label);
      if (source) item.append(" ", link("Source", source));
      milestones.append(item);
    }
    body.append(element("p", project.description));
    if (project.links?.length) {
      const links = element("p");
      project.links.forEach(([label, url], index) => {
        if (index > 0) links.append(" · ");
        const projectLink = link(label, url);
        projectLink.setAttribute("aria-label", label + " — " + project.name);
        links.append(projectLink);
      });
      body.append(links);
    }
    body.append(next, milestones);
    details.append(summary, body);
    container.append(details);
  }
}

function renderUpdates(visible) {
  const container = byId("updates");
  container.replaceChildren();
  const visibleUpdates = [...updates].sort((a, b) => b.date.localeCompare(a.date))
    .filter(({ notes }) => visible.some(({ id }) => notes[id]));
  visibleUpdates.forEach(({ date, notes }, index) => {
    const details = element("details");
    details.open = index === 0;
    const summary = element("summary");
    summary.append(timeElement(date));
    const list = element("ul", null, "milestones");
    for (const project of visible) {
      if (!notes[project.id]) continue;
      const item = element("li");
      item.append(element("strong", project.name), " · " + notes[project.id]);
      list.append(item);
    }
    details.append(summary, list);
    container.append(details);
  });
}

function openLinkedProject() {
  const id = location.hash.slice(1);
  if (!projects.some((project) => project.id === id)) return;
  if (!byId(id)) {
    byId("filter").value = "";
    render();
  }
  byId(id).open = true;
}

function render() {
  const filter = byId("filter").value;
  const visible = projects.filter(({ type }) => !filter || type === filter);
  renderTimeline(visible);
  renderProjects(visible);
  renderUpdates(visible);
}
byId("updated").replaceWith(timeElement(updated));
byId("filter").addEventListener("change", render);
byId("timeline").addEventListener("click", (event) => {
  const target = event.target.closest('a[href^="#"]');
  if (target) byId(target.hash.slice(1)).open = true;
});
window.addEventListener("hashchange", openLinkedProject);
render();
openLinkedProject();
