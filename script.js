let processes = [];
let simulationResults = {};

class Process {
    constructor(id, arrivalTime, burstTime, priority) {
        this.id = id;
        this.arrivalTime = parseInt(arrivalTime);
        this.burstTime = parseInt(burstTime);
        this.originalBurstTime = parseInt(burstTime);
        this.priority = priority;
        this.completionTime = 0;
        this.turnaroundTime = 0;
        this.waitingTime = 0;
        this.responseTime = -1;
        this.startTime = -1;
    }
}

class SchedulingAlgorithms {
    static fcfs(processes) {
        const sortedProcesses = [...processes].sort((a, b) => a.arrivalTime - b.arrivalTime);
        const timeline = [];
        let currentTime = 0;
        
        sortedProcesses.forEach(process => {
            if (currentTime < process.arrivalTime) currentTime = process.arrivalTime;
            
            process.startTime = currentTime;
            process.responseTime = currentTime - process.arrivalTime;
            
            timeline.push({ processId: process.id, startTime: currentTime, endTime: currentTime + process.burstTime });
            
            currentTime += process.burstTime;
            process.completionTime = currentTime;
            process.turnaroundTime = process.completionTime - process.arrivalTime;
            process.waitingTime = process.turnaroundTime - process.burstTime;
        });
        
        return { timeline, processes: sortedProcesses };
    }
    
    static sjfNonPreemptive(processes) {
        const sortedProcesses = [...processes];
        const timeline = [];
        let currentTime = 0;
        const completed = [];
        
        while (completed.length < sortedProcesses.length) {
            const available = sortedProcesses.filter(p => p.arrivalTime <= currentTime && !completed.includes(p));
            
            if (available.length === 0) {
                const nextArrival = Math.min(...sortedProcesses.filter(p => !completed.includes(p)).map(p => p.arrivalTime));
                currentTime = nextArrival;
                continue;
            }
            
            available.sort((a, b) => a.burstTime - b.burstTime);
            const process = available[0];
            
            process.startTime = currentTime;
            if (process.responseTime === -1) process.responseTime = currentTime - process.arrivalTime;
            
            timeline.push({ processId: process.id, startTime: currentTime, endTime: currentTime + process.burstTime });
            
            currentTime += process.burstTime;
            process.completionTime = currentTime;
            process.turnaroundTime = process.completionTime - process.arrivalTime;
            process.waitingTime = process.turnaroundTime - process.burstTime;
            completed.push(process);
        }
        
        return { timeline, processes: sortedProcesses };
    }
    
    static sjfPreemptive(processes) {
        const sortedProcesses = [...processes];
        const timeline = [];
        let currentTime = 0;
        const completed = [];
        
        while (completed.length < sortedProcesses.length) {
            const available = sortedProcesses.filter(p => p.arrivalTime <= currentTime && !completed.includes(p) && p.burstTime > 0);
            
            if (available.length === 0) {
                const nextArrival = Math.min(...sortedProcesses.filter(p => !completed.includes(p)).map(p => p.arrivalTime));
                currentTime = nextArrival;
                continue;
            }
            
            available.sort((a, b) => a.burstTime - b.burstTime);
            const process = available[0];
            
            if (process.responseTime === -1) process.responseTime = currentTime - process.arrivalTime;
            if (process.startTime === -1) process.startTime = currentTime;
            
            const nextEventTime = Math.min(...sortedProcesses.filter(p => p.arrivalTime > currentTime && !completed.includes(p)).map(p => p.arrivalTime));
            const timeSlice = nextEventTime > currentTime ? Math.min(process.burstTime, nextEventTime - currentTime) : process.burstTime;
            
            timeline.push({ processId: process.id, startTime: currentTime, endTime: currentTime + timeSlice });
            
            currentTime += timeSlice;
            process.burstTime -= timeSlice;
            
            if (process.burstTime === 0) {
                process.completionTime = currentTime;
                process.turnaroundTime = process.completionTime - process.arrivalTime;
                process.waitingTime = process.turnaroundTime - process.originalBurstTime;
                completed.push(process);
            }
        }
        
        sortedProcesses.forEach(p => p.burstTime = p.originalBurstTime);
        return { timeline, processes: sortedProcesses };
    }
    
    static roundRobin(processes, quantum = 2) {
        const sortedProcesses = [...processes];
        const timeline = [];
        const queue = [];
        let currentTime = 0;
        const completed = [];
        const inQueue = new Set();
        
        const addToQueue = (process) => {
            if (!inQueue.has(process.id) && !completed.includes(process)) {
                queue.push(process);
                inQueue.add(process.id);
            }
        };
        
        while (completed.length < sortedProcesses.length) {
            sortedProcesses.forEach(process => {
                if (process.arrivalTime <= currentTime && !inQueue.has(process.id) && !completed.includes(process)) {
                    addToQueue(process);
                }
            });
            
            if (queue.length === 0) {
                const nextArrival = Math.min(...sortedProcesses.filter(p => !completed.includes(p)).map(p => p.arrivalTime));
                currentTime = nextArrival;
                continue;
            }
            
            const process = queue.shift();
            inQueue.delete(process.id);
            
            if (process.responseTime === -1) process.responseTime = currentTime - process.arrivalTime;
            if (process.startTime === -1) process.startTime = currentTime;
            
            const executionTime = Math.min(process.burstTime, quantum);
            
            timeline.push({ processId: process.id, startTime: currentTime, endTime: currentTime + executionTime });
            
            currentTime += executionTime;
            process.burstTime -= executionTime;
            
            sortedProcesses.forEach(p => {
                if (p.arrivalTime <= currentTime && p.arrivalTime > currentTime - executionTime && !inQueue.has(p.id) && !completed.includes(p) && p.id !== process.id) {
                    addToQueue(p);
                }
            });
            
            if (process.burstTime > 0) addToQueue(process);
            else {
                process.completionTime = currentTime;
                process.turnaroundTime = process.completionTime - process.arrivalTime;
                process.waitingTime = process.turnaroundTime - process.originalBurstTime;
                completed.push(process);
            }
        }
        
        sortedProcesses.forEach(p => p.burstTime = p.originalBurstTime);
        return { timeline, processes: sortedProcesses };
    }
    
    static priorityNonPreemptive(processes) {
        const sortedProcesses = [...processes];
        const timeline = [];
        let currentTime = 0;
        const completed = [];
        const priorityOrder = { 'high': 3, 'normal': 2, 'low': 1 };
        
        while (completed.length < sortedProcesses.length) {
            const available = sortedProcesses.filter(p => p.arrivalTime <= currentTime && !completed.includes(p));
            
            if (available.length === 0) {
                const nextArrival = Math.min(...sortedProcesses.filter(p => !completed.includes(p)).map(p => p.arrivalTime));
                currentTime = nextArrival;
                continue;
            }
            
            available.sort((a, b) => {
                const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
                if (priorityDiff !== 0) return priorityDiff;
                return a.arrivalTime - b.arrivalTime;
            });
            
            const process = available[0];
            
            process.startTime = currentTime;
            if (process.responseTime === -1) process.responseTime = currentTime - process.arrivalTime;
            
            timeline.push({ processId: process.id, startTime: currentTime, endTime: currentTime + process.burstTime });
            
            currentTime += process.burstTime;
            process.completionTime = currentTime;
            process.turnaroundTime = process.completionTime - process.arrivalTime;
            process.waitingTime = process.turnaroundTime - process.burstTime;
            completed.push(process);
        }
        
        return { timeline, processes: sortedProcesses };
    }
    
    static priorityPreemptive(processes) {
        const sortedProcesses = [...processes];
        const timeline = [];
        let currentTime = 0;
        const completed = [];
        const priorityOrder = { 'high': 3, 'normal': 2, 'low': 1 };
        
        while (completed.length < sortedProcesses.length) {
            const available = sortedProcesses.filter(p => p.arrivalTime <= currentTime && !completed.includes(p) && p.burstTime > 0);
            
            if (available.length === 0) {
                const nextArrival = Math.min(...sortedProcesses.filter(p => !completed.includes(p)).map(p => p.arrivalTime));
                currentTime = nextArrival;
                continue;
            }
            
            available.sort((a, b) => {
                const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
                if (priorityDiff !== 0) return priorityDiff;
                if (a.burstTime !== b.burstTime) return a.burstTime - b.burstTime;
                return a.arrivalTime - b.arrivalTime;
            });
            
            const process = available[0];
            
            if (process.responseTime === -1) process.responseTime = currentTime - process.arrivalTime;
            if (process.startTime === -1) process.startTime = currentTime;
            
            const nextEventTime = Math.min(...sortedProcesses.filter(p => p.arrivalTime > currentTime && !completed.includes(p)).map(p => p.arrivalTime));
            const timeSlice = nextEventTime > currentTime ? Math.min(process.burstTime, nextEventTime - currentTime) : process.burstTime;
            
            timeline.push({ processId: process.id, startTime: currentTime, endTime: currentTime + timeSlice });
            
            currentTime += timeSlice;
            process.burstTime -= timeSlice;
            
            if (process.burstTime === 0) {
                process.completionTime = currentTime;
                process.turnaroundTime = process.completionTime - process.arrivalTime;
                process.waitingTime = process.turnaroundTime - process.originalBurstTime;
                completed.push(process);
            }
        }
        
        sortedProcesses.forEach(p => p.burstTime = p.originalBurstTime);
        return { timeline, processes: sortedProcesses };
    }
}

function addProcess() {
    const id = document.getElementById('processId').value.trim();
    const arrivalTime = parseInt(document.getElementById('arrivalTime').value);
    const burstTime = parseInt(document.getElementById('burstTime').value);
    const priority = document.getElementById('priority').value;
    
    if (!id || isNaN(arrivalTime) || isNaN(burstTime) || burstTime <= 0) {
        showAlert('Lütfen tüm alanları doğru şekilde doldurun!', 'error');
        return;
    }
    
    if (processes.some(p => p.id === id)) {
        showAlert('Bu Process ID zaten mevcut!', 'error');
        return;
    }
    
    processes.push(new Process(id, arrivalTime, burstTime, priority));
    updateProcessTable();
    clearForm();
    showAlert(`Process ${id} başarıyla eklendi!`, 'success');
}

function clearForm() {
    document.getElementById('processId').value = '';
    document.getElementById('arrivalTime').value = '0';
    document.getElementById('burstTime').value = '5';
    document.getElementById('priority').value = 'normal';
}

function updateProcessTable() {
    const tableDiv = document.getElementById('processTable');
    
    if (processes.length === 0) {
        tableDiv.innerHTML = '<p>Henüz process eklenmedi.</p>';
        return;
    }
    
    let html = '<table><thead><tr><th>Process ID</th><th>Varış Zamanı</th><th>İşlem Süresi</th><th>Öncelik</th><th>İşlem</th></tr></thead><tbody>';
    
    processes.forEach((process, index) => {
        const priorityText = { 'high': 'Yüksek', 'normal': 'Normal', 'low': 'Düşük' }[process.priority];
        
        html += `<tr>
            <td>${process.id}</td>
            <td>${process.arrivalTime}</td>
            <td>${process.burstTime}</td>
            <td>${priorityText}</td>
            <td><button onclick="removeProcess(${index})" style="padding: 0.25rem 0.5rem; font-size: 0.8rem;">Sil</button></td>
        </tr>`;
    });
    
    html += '</tbody></table>';
    tableDiv.innerHTML = html;
}

function removeProcess(index) {
    processes.splice(index, 1);
    updateProcessTable();
    showAlert('Process silindi!', 'info');
}

function clearProcesses() {
    processes = [];
    updateProcessTable();
    document.getElementById('results').style.display = 'none';
    showAlert('Tüm processler temizlendi!', 'info');
}

function loadDefault() {
    processes = [
        new Process('P1', 0, 4, 'high'),
        new Process('P2', 1, 5, 'normal'),
        new Process('P3', 2, 2, 'low'),
        new Process('P4', 3, 1, 'high'),
        new Process('P5', 4, 6, 'normal')
    ];
    updateProcessTable();
    showAlert('Örnek veriler yüklendi!', 'success');
}

function runSimulation() {
    if (processes.length === 0) {
        showAlert('Lütfen önce process ekleyin!', 'error');
        return;
    }
    
    const selectedAlgorithms = [];
    const checkboxes = document.querySelectorAll('.checkbox-group input[type="checkbox"]:checked');
    
    checkboxes.forEach(checkbox => selectedAlgorithms.push(checkbox.value));
    
    if (selectedAlgorithms.length === 0) {
        showAlert('Lütfen en az bir algoritma seçin!', 'error');
        return;
    }
    
    simulationResults = {};
    
    selectedAlgorithms.forEach(algorithm => {
        const processCopy = processes.map(p => new Process(p.id, p.arrivalTime, p.burstTime, p.priority));
        
        switch(algorithm) {
            case 'fcfs':
                simulationResults['FCFS'] = SchedulingAlgorithms.fcfs(processCopy);
                break;
            case 'sjf_nonpreemptive':
                simulationResults['Non-Preemptive SJF'] = SchedulingAlgorithms.sjfNonPreemptive(processCopy);
                break;
            case 'sjf_preemptive':
                simulationResults['Preemptive SJF'] = SchedulingAlgorithms.sjfPreemptive(processCopy);
                break;
            case 'roundrobin':
                simulationResults['Round Robin'] = SchedulingAlgorithms.roundRobin(processCopy, 2);
                break;
            case 'priority_nonpreemptive':
                simulationResults['Non-Preemptive Priority'] = SchedulingAlgorithms.priorityNonPreemptive(processCopy);
                break;
            case 'priority_preemptive':
                simulationResults['Preemptive Priority'] = SchedulingAlgorithms.priorityPreemptive(processCopy);
                break;
        }
    });
    
    displayResults();
    document.getElementById('results').style.display = 'block';
    showAlert('Simülasyon tamamlandı!', 'success');
}

function displayResults() {
    const container = document.getElementById('resultsContainer');
    let html = '';
    
    Object.keys(simulationResults).forEach(algorithmName => {
        const result = simulationResults[algorithmName];
        const metrics = calculateMetrics(result.processes);
        
        html += `<div class="result-card">
            <h4>${algorithmName}</h4>
            <div class="metric-grid">
                <div class="metric">
                    <div class="metric-label">Ortalama Bekleme Süresi</div>
                    <div class="metric-value">${metrics.avgWaitingTime.toFixed(2)}</div>
                </div>
                <div class="metric">
                    <div class="metric-label">Ortalama Çevrim Süresi</div>
                    <div class="metric-value">${metrics.avgTurnaroundTime.toFixed(2)}</div>
                </div>
                <div class="metric">
                    <div class="metric-label">CPU Verimliliği</div>
                    <div class="metric-value">${metrics.cpuEfficiency.toFixed(1)}%</div>
                </div>
                <div class="metric">
                    <div class="metric-label">Throughput</div>
                    <div class="metric-value">${metrics.throughput.toFixed(3)}</div>
                </div>
            </div>
            
            <h5>Process Detayları ve Zaman Çizelgesi</h5>
            <div class="process-timeline-container">`;
        
        result.processes.forEach((process, processIndex) => {
            const processSegments = result.timeline.filter(t => t.processId === process.id);
            const colors = ['#ff6b9d', '#c66cfd', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff'];
            const processColor = colors[processIndex % colors.length];
            
            html += `<div class="process-timeline-row">
                <div class="process-info">
                    <strong>${process.id}</strong>
                    <div class="process-metrics">
                        <span>Bekleme: ${process.waitingTime}</span>
                        <span>Çevrim: ${process.turnaroundTime}</span>
                    </div>
                </div>
                <div class="process-gantt">
                    <div class="process-gantt-bar">`;
            
            processSegments.forEach((segment, segmentIndex) => {
                const totalTime = Math.max(...result.timeline.map(t => t.endTime));
                const scale = 400 / totalTime;
                const left = segment.startTime * scale;
                const width = (segment.endTime - segment.startTime) * scale;
                
                html += `<div class="process-segment" style="
                    left: ${left}px;
                    width: ${width}px;
                    background: ${processColor};
                    border: 1px solid rgba(255,255,255,0.3);
                " title="${segment.startTime}-${segment.endTime}"></div>`;
            });
            
            html += `</div>
                        <div class="process-time-labels">
                            <span>0</span>
                            <span>${Math.max(...result.timeline.map(t => t.endTime))}</span>
                        </div>
                    </div>
                </div>`;
        });
        
        html += `</div>
            
            <div class="detailed-table">
                <h5>Detaylı Tablo</h5>
                <table>
                    <thead>
                        <tr>
                            <th>Process</th>
                            <th>Bekleme Süresi</th>
                            <th>Çevrim Süresi</th>
                            <th>Tamamlanma Zamanı</th>
                            <th>Yanıt Süresi</th>
                        </tr>
                    </thead>
                    <tbody>`;
        
        result.processes.forEach(process => {
            html += `<tr>
                <td>${process.id}</td>
                <td>${process.waitingTime}</td>
                <td>${process.turnaroundTime}</td>
                <td>${process.completionTime}</td>
                <td>${process.responseTime}</td>
            </tr>`;
        });
        
        html += `</tbody></table></div></div>`;
    });
    
    container.innerHTML = html;
}

function calculateMetrics(processes) {
    const totalWaitingTime = processes.reduce((sum, p) => sum + p.waitingTime, 0);
    const totalTurnaroundTime = processes.reduce((sum, p) => sum + p.turnaroundTime, 0);
    const avgWaitingTime = totalWaitingTime / processes.length;
    const avgTurnaroundTime = totalTurnaroundTime / processes.length;
    
    const totalTime = Math.max(...processes.map(p => p.completionTime));
    const totalBurstTime = processes.reduce((sum, p) => sum + p.originalBurstTime, 0);
    const cpuEfficiency = (totalBurstTime / totalTime) * 100;
    const throughput = processes.length / totalTime;
    
    return { avgWaitingTime, avgTurnaroundTime, cpuEfficiency, throughput };
}

function showAlert(message, type) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.textContent = message;
    
    const main = document.querySelector('main');
    main.insertBefore(alertDiv, main.firstChild);
    
    setTimeout(() => alertDiv.remove(), 3000);
}

document.addEventListener('DOMContentLoaded', function() {
    updateProcessTable();
    
    const navLinks = document.querySelectorAll('nav a');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href').substring(1);
            
            document.querySelectorAll('section').forEach(section => section.classList.remove('active'));
            
            const targetSection = document.getElementById(targetId);
            if (targetSection) targetSection.classList.add('active');
        });
    });
});