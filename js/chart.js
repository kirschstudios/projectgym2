export function drawSmoothLineChart(canvasId, dataPoints) {
    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    if (!dataPoints || dataPoints.length === 0) {
        ctx.fillStyle = '#a3aed1';
        ctx.font = '16px Inter';
        ctx.fillText('No data available', width / 2 - 50, height / 2);
        return;
    }

    // Sort by date just in case
    dataPoints.sort((a, b) => new Date(a.date) - new Date(b.date));

    const padding = 40;
    const maxWeight = Math.max(...dataPoints.map(d => d.weight));
    const minWeight = Math.min(...dataPoints.map(d => d.weight));
    const yRange = (maxWeight - minWeight) || 10; 
    
    const scaleX = (width - padding * 2) / Math.max(1, (dataPoints.length - 1));
    const scaleY = (height - padding * 2) / yRange;

    // Draw Grid and Y-Axis labels
    ctx.strokeStyle = '#e0e5f2';
    ctx.lineWidth = 1;
    ctx.font = '12px Inter';
    ctx.fillStyle = '#a3aed1';
    
    for (let i = 0; i <= 4; i++) {
        const yValue = minWeight + (yRange / 4) * i;
        const yPos = height - padding - ((yValue - minWeight) * scaleY);
        
        ctx.beginPath();
        ctx.moveTo(padding, yPos);
        ctx.lineTo(width - padding, yPos);
        ctx.stroke();
        
        ctx.fillText(yValue.toFixed(1), 5, yPos + 4);
    }

    // Draw Line
    ctx.beginPath();
    ctx.strokeStyle = '#4318ff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    dataPoints.forEach((point, index) => {
        const xPos = padding + (index * scaleX);
        const yPos = height - padding - ((point.weight - minWeight) * scaleY);
        
        if (index === 0) ctx.moveTo(xPos, yPos);
        else ctx.lineTo(xPos, yPos);
    });
    ctx.stroke();

    // Draw Points
    ctx.fillStyle = '#ffffff';
    dataPoints.forEach((point, index) => {
        const xPos = padding + (index * scaleX);
        const yPos = height - padding - ((point.weight - minWeight) * scaleY);
        
        ctx.beginPath();
        ctx.arc(xPos, yPos, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke(); // uses the strokeStyle from the line
    });
}