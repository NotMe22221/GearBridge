// The approval dialog. Focus starts on the heading, which Enter cannot activate, so a
// stray Enter never approves. Escape and the decline button both answer "no".
export function openReviewDialog(content) {
    return new Promise((resolve) => {
        const dialog = document.createElement("dialog");
        dialog.className = "review-dialog";
        dialog.setAttribute("aria-labelledby", "review-title");
        const heading = document.createElement("h2");
        heading.id = "review-title";
        heading.textContent = content.title;
        heading.tabIndex = -1;
        heading.autofocus = true;
        const badge = document.createElement("p");
        badge.className = "demo-badge";
        badge.textContent = "LOCAL DEMO · no real booking";
        const sentence = document.createElement("p");
        sentence.textContent = content.sentence;
        const list = document.createElement("dl");
        for (const [label, value] of Object.entries(content.details)) {
            const dt = document.createElement("dt");
            dt.textContent = label;
            const dd = document.createElement("dd");
            dd.textContent = value;
            list.append(dt, dd);
        }
        const exact = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "Exact call (technical details)";
        const pre = document.createElement("pre");
        pre.textContent = content.exact;
        exact.append(summary, pre);
        const actions = document.createElement("div");
        actions.className = "review-actions";
        const confirm = document.createElement("button");
        confirm.type = "button";
        confirm.className = "primary";
        confirm.textContent = content.confirm;
        confirm.addEventListener("click", () => dialog.close("confirm"));
        const decline = document.createElement("button");
        decline.type = "button";
        decline.className = "secondary";
        decline.textContent = content.decline;
        decline.addEventListener("click", () => dialog.close("decline"));
        actions.append(confirm, decline);
        dialog.append(heading, badge, sentence, list, exact, actions);
        dialog.addEventListener("close", () => {
            const ok = dialog.returnValue === "confirm";
            dialog.remove();
            resolve(ok);
        });
        document.body.append(dialog);
        dialog.showModal();
        heading.focus();
    });
}
