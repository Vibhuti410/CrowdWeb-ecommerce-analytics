const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = 5000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const userDataPath = path.join(__dirname, 'data', 'users.txt');
const trafficLogPath = path.join(__dirname, 'data', 'traffic_logs.txt');

// Serve homepage
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Serve analytics page
app.get('/analytics', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'analytics.html'));
});

// Serve product insights page
app.get('/products', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'products.html'));
});

// Log user data and traffic
app.post('/log-user', (req, res) => {
    const { age, income, product } = req.body;
    const timestamp = new Date().toISOString();

    const userData = {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        visitTime: timestamp,
        age,
        income,
        product
    };

    fs.appendFile(userDataPath, JSON.stringify(userData) + '\n', () => {});
    
    const trafficData = {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        timestamp
    };

    fs.appendFile(trafficLogPath, JSON.stringify(trafficData) + '\n', () => {});
    res.json({ message: 'User data and traffic logged successfully' });
});

// Track traffic
app.get('/track-traffic', (req, res) => {
    const traffic = {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        timestamp: new Date().toISOString()
    };

    fs.appendFile(trafficLogPath, JSON.stringify(traffic) + '\n', () => {
        res.json({ message: 'Traffic logged' });
    });
});

// View all traffic logs
app.get('/view-traffic', (req, res) => {
    fs.readFile(trafficLogPath, 'utf-8', (err, data) => {
        if (err) return res.status(500).json({ message: 'Error reading traffic logs' });
        const logs = data.trim().split('\n').map(line => JSON.parse(line));
        res.json({ logs });
    });
});

// Filter traffic logs
app.get('/filter-traffic', (req, res) => {
    const { browser, date } = req.query;

    fs.readFile(trafficLogPath, 'utf-8', (err, data) => {
        if (err) return res.status(500).json({ message: 'Error reading traffic logs' });

        let logs = data.trim().split('\n').map(line => JSON.parse(line));

        if (browser) {
            logs = logs.filter(log => log.userAgent.toLowerCase().includes(browser.toLowerCase()));
        }

        if (date) {
            logs = logs.filter(log => log.timestamp.startsWith(date));
        }

        res.json({ logs });
    });
});

// Clear logs
app.delete('/clear-logs', (req, res) => {
    fs.writeFile(userDataPath, '', () => {});
    fs.writeFile(trafficLogPath, '', () => {});
    res.json({ message: 'All logs cleared successfully' });
});

// Export logs to CSV
app.get('/export-logs', (req, res) => {
    fs.readFile(trafficLogPath, 'utf-8', (err, data) => {
        if (err) return res.status(500).send('Error reading logs');

        const logs = data.trim().split('\n').map(line => JSON.parse(line));

        const csvLines = ['IP,User Agent,Timestamp'];
        logs.forEach(log => {
            const row = `"${log.ip}","${log.userAgent.replace(/"/g, '""')}","${log.timestamp}"`;
            csvLines.push(row);
        });

        const csvContent = csvLines.join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="traffic_logs.csv"');
        res.send(csvContent);
    });
});


// Generate fake traffic
app.post('/generate-fake-traffic', (req, res) => {
    const fakeBrowsers = ['Chrome', 'Firefox', 'Safari', 'Edge'];
    const entries = [];

    for (let i = 0; i < 10; i++) {
        const fake = {
            ip: `192.168.0.${Math.floor(Math.random() * 255)}`,
            userAgent: fakeBrowsers[Math.floor(Math.random() * fakeBrowsers.length)],
            timestamp: new Date().toISOString()
        };
        entries.push(JSON.stringify(fake));
    }

    fs.appendFile(trafficLogPath, entries.join('\n') + '\n', () => {
        res.json({ message: 'Fake traffic generated successfully' });
    });
});

// Analytics API
app.get('/get-analytics', (req, res) => {
    fs.readFile(userDataPath, 'utf-8', (err, raw) => {
        if (err) return res.status(500).json({ message: 'Error reading user data' });

        const logs = raw.trim().split('\n').map(line => JSON.parse(line));

        const ageTimes = {};
        const incomeDist = { 'Low (0-20k)': 0, 'Medium (20k-50k)': 0, 'High (50k+)': 0 };
        const browserUsage = {};

        logs.forEach(log => {
            const hour = new Date(log.visitTime).getHours();
            const label = `${hour}:00`;
            const ageGroup = getAgeGroup(log.age);

            // Age vs Time
            if (!ageTimes[ageGroup]) ageTimes[ageGroup] = {};
            ageTimes[ageGroup][label] = (ageTimes[ageGroup][label] || 0) + 1;

            // Income Dist
            if (incomeDist[log.income] !== undefined) {
                incomeDist[log.income]++;
            }

            // Browser Stats
            const ua = log.userAgent;
            let browser = 'Other';
            if (ua.includes('Chrome')) browser = 'Chrome';
            else if (ua.includes('Firefox')) browser = 'Firefox';
            else if (ua.includes('Safari') && !ua.includes('Chrome')) browser = 'Safari';
            browserUsage[browser] = (browserUsage[browser] || 0) + 1;
        });

        const labels = Array.from({ length: 24 }, (_, h) => `${h}:00`);
        const datasets = Object.entries(ageTimes).map(([ageGroup, values]) => ({
            label: ageGroup,
            data: labels.map(label => values[label] || 0),
            borderWidth: 2,
            fill: false
        }));

        res.json({
            ageTimes: { labels, datasets },
            incomeDist,
            browserUsage
        });
    });
});

// Product Stats
app.get('/get-product-stats', (req, res) => {
    fs.readFile(userDataPath, 'utf-8', (err, raw) => {
        if (err) return res.status(500).json({ message: 'Error reading user data' });

        const logs = raw.trim().split('\n').map(line => JSON.parse(line));
        const ageGroups = ['<18', '18-25', '26-35', '36-50', '50+'];
        const productTypes = ['Electronics', 'Clothing', 'Groceries', 'Beauty'];

        const stats = {};
        ageGroups.forEach(age => {
            stats[age] = {};
            productTypes.forEach(p => stats[age][p] = 0);
        });

        logs.forEach(log => {
            const group = getAgeGroup(log.age);
            if (stats[group] && stats[group][log.product] !== undefined) {
                stats[group][log.product]++;
            }
        });

        const datasets = productTypes.map(product => ({
            label: product,
            data: ageGroups.map(group => stats[group][product]),
            backgroundColor: getRandomColor()
        }));

        res.json({ ageGroups, datasets });
    });
});

// Helpers
function getAgeGroup(age) {
    age = parseInt(age);
    if (age < 18) return '<18';
    if (age <= 25) return '18-25';
    if (age <= 35) return '26-35';
    if (age <= 50) return '36-50';
    return '50+';
}

function getRandomColor() {
    const colors = ['#4CAF50', '#FFC107', '#F44336', '#2196F3', '#9C27B0', '#00BCD4'];
    return colors[Math.floor(Math.random() * colors.length)];
}
// Serve traffic log viewer page
app.get('/logs', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'logs.html'));
});


app.get('/export-user-logs', (req, res) => {
    fs.readFile(userDataPath, 'utf-8', (err, data) => {
        if (err) return res.status(500).send('Error reading user data');

        const logs = data.trim().split('\n').map(line => JSON.parse(line));

        const csvHeaders = 'ip,userAgent,visitTime,age,income,product\n';
        const csvRows = logs.map(log =>
            `${log.ip},"${log.userAgent}",${log.visitTime},${log.age},"${log.income}","${log.product}"`
        );

        const csvData = csvHeaders + csvRows.join('\n');

        res.setHeader('Content-Disposition', 'attachment; filename="user_logs.csv"');
        res.setHeader('Content-Type', 'text/csv');
        res.send(csvData);
    });
});


app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});
