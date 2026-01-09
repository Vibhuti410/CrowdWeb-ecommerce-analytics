document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('userForm');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const age = document.getElementById('age').value;
        const income = document.getElementById('income').value;
        const product = document.getElementById('product').value;

        const data = { age, income, product };

        try {
            const response = await fetch('/log-user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            const result = await response.json();
            alert(result.message || "User data logged!");
            form.reset();
        } catch (error) {
            console.error("Error logging data:", error);
            alert("There was an error logging your data.");
        }
    });

    // Automatically trigger traffic logging on page load
    fetch('/track-traffic')
        .then(res => res.json())
        .then(data => console.log("Traffic logged:", data.message))
        .catch(err => console.error("Traffic logging failed:", err));
});
