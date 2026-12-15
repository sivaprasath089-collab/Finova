
let balance = 85450;
let income = 120000;
let expense = 34550;

function updateDashboard() {
    document.getElementById("balance").textContent =
        "₹" + balance.toLocaleString("en-IN");

    document.getElementById("income").textContent =
        "₹" + income.toLocaleString("en-IN");

    document.getElementById("expense").textContent =
        "₹" + expense.toLocaleString("en-IN");
}

function addTransaction() {
    const name = prompt("Enter transaction name:");
    if (!name || !name.trim()) return;

    const amount = Number(prompt("Enter amount in ₹:"));

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Please enter a valid positive amount.");
        return;
    }

    const type = prompt("Type 'income' or 'expense':");
    if (!type) return;

    const normalizedType = type.trim().toLowerCase();

    if (normalizedType !== "income" && normalizedType !== "expense") {
        alert("Please enter income or expense.");
        return;
    }

    if (normalizedType === "income") {
        income += amount;
        balance += amount;
    } else {
        expense += amount;
        balance -= amount;
    }

    const item = document.createElement("div");
    item.className = "transaction";

    const icon = document.createElement("div");
    icon.className = "transaction-icon";
    icon.textContent = normalizedType === "income" ? "💰" : "💳";

    const info = document.createElement("div");
    info.className = "transaction-info";

    const title = document.createElement("strong");
    title.textContent = name.trim();

    const date = document.createElement("small");
    date.textContent = "Just now · Personal";

    info.append(title, date);

    const value = document.createElement("strong");
    value.className = normalizedType === "income" ? "positive" : "negative";
    value.textContent =
        (normalizedType === "income" ? "+ " : "- ") +
        "₹" + amount.toLocaleString("en-IN");

    item.append(icon, info, value);

    document.getElementById("transaction-list").prepend(item);

    updateDashboard();
}

function askAI() {
    alert(
        "Welcome to FINOVA AI!\n\n" +
        "Your personal finance assistant interface is ready.\n" +
        "AI integration will be added in the next development phase."
    );
}

updateDashboard();
