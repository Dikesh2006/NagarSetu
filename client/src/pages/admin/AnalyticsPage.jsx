import { useEffect, useState, useCallback } from 'react';
import { Download, FileText, Calendar, RotateCcw } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api from '../../api/axios';

const DARK_TOOLTIP = {
  backgroundColor: '#101719',
  border: '1px solid #303A3D',
  borderRadius: '8px',
  color: '#EDEEEF',
  fontSize: '12px',
};

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [trendMode, setTrendMode] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async (sDate = startDate, eDate = endDate) => {
    setLoading(true);
    try {
      const params = {};
      if (sDate) params.startDate = sDate;
      if (eDate) params.endDate = eDate;
      const res = await api.get('/analytics/admin', { params });
      setData(res.data);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleDownloadCSV = async () => {
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await api.get('/analytics/export', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `nagarsetu-reports-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const handleDownloadPDF = () => {
    if (!data) return;
    const ov = data.overview || {};
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    doc.setFontSize(18);
    doc.setTextColor(16, 23, 25);
    doc.text('NagarSetu — Municipal Civic Analytics Report', 14, 18);

    doc.setFontSize(10);
    doc.setTextColor(90, 100, 105);
    const rangeLabel =
      startDate || endDate
        ? `Date Range: ${startDate || 'Start'} to ${endDate || 'Present'}`
        : 'Date Range: All Records';
    doc.text(`${rangeLabel}  |  Generated: ${new Date().toLocaleString()}`, 14, 25);

    autoTable(doc, {
      startY: 31,
      head: [['Metric', 'Value']],
      body: [
        ['Total Complaints Received', String(ov.totalReports ?? 0)],
        ['Resolved Complaints', String(ov.resolvedReports ?? 0)],
        ['Pending / Open Queue', String(ov.pendingReports ?? 0)],
        ['In Progress', String(ov.inProgressReports ?? 0)],
        ['Rejected Complaints', String(ov.rejectedReports ?? 0)],
        ['AI Verified', String(ov.aiVerifiedReports ?? 0)],
        ['Manual Verification Queue', String(ov.manualVerificationReports ?? 0)],
        ['Resolution Rate', `${ov.resolutionRate ?? 0}%`],
        ['Average Resolution Time', `${ov.avgResolutionHours ?? 0} hours`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [35, 180, 172], textColor: [6, 8, 9] },
      styles: { fontSize: 9 },
    });

    const afterOverviewY = doc.lastAutoTable?.finalY ? doc.lastAutoTable.finalY + 8 : 95;

    autoTable(doc, {
      startY: afterOverviewY,
      head: [['Category', 'Total', 'Resolved', 'Open']],
      body: (data.byCategory || []).map((c) => [
        c.category,
        String(c.total),
        String(c.resolved),
        String(c.pending),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [16, 23, 25], textColor: [237, 238, 239] },
      styles: { fontSize: 9 },
    });

    const afterCatY = doc.lastAutoTable?.finalY ? doc.lastAutoTable.finalY + 8 : 155;

    autoTable(doc, {
      startY: afterCatY,
      head: [['Department', 'Code', 'Total', 'Open', 'Resolved', 'Rate %', 'Avg TAT']],
      body: (data.departmentPerformance || []).map((d) => [
        d.name,
        d.code,
        String(d.total),
        String(d.open),
        String(d.resolved),
        `${d.resolutionRate}%`,
        `${d.avgResolutionHours}h`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [16, 23, 25], textColor: [237, 238, 239] },
      styles: { fontSize: 8.5 },
    });

    if ((data.byArea || []).length > 0) {
      const afterDeptY = doc.lastAutoTable?.finalY ? doc.lastAutoTable.finalY + 8 : 220;
      autoTable(doc, {
        startY: afterDeptY,
        head: [['Bhopal Area / Ward', 'Total', 'Resolved', 'High/Critical']],
        body: data.byArea.map((a) => [
          a.area,
          String(a.total),
          String(a.resolved),
          String(a.highPriority),
        ]),
        theme: 'striped',
        headStyles: { fillColor: [44, 67, 72], textColor: [237, 238, 239] },
        styles: { fontSize: 8.5 },
      });
    }

    doc.save(`nagarsetu-report-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const ov = data?.overview || {};

  return (
    <DashboardLayout
      title="Reports & Analytics"
      subtitle="Database-driven municipal insights, SLA turnaround times, date filters, CSV & PDF export"
    >
      {loading ? (
        <LoadingSpinner fullPage label="Compiling municipal telemetry..." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-[#172124] p-4 rounded-xl border border-[#303A3D]">
            <div className="flex flex-col sm:flex-row flex-wrap sm:items-center gap-3">
              <div className="inline-flex w-full sm:w-auto bg-[#101719] p-1 rounded-lg border border-[#303A3D]">
                <button
                  type="button"
                  onClick={() => setTrendMode('monthly')}
                  className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs font-semibold ${
                    trendMode === 'monthly' ? 'bg-[#23B4AC] text-[#060809]' : 'text-[#A5A8A9]'
                  }`}
                >
                  Monthly Report
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode('daily')}
                  className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-md text-xs font-semibold ${
                    trendMode === 'daily' ? 'bg-[#23B4AC] text-[#060809]' : 'text-[#A5A8A9]'
                  }`}
                >
                  Daily (14 Days)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <Calendar className="w-4 h-4 text-[#23B4AC] shrink-0" />
                <input
                  type="date"
                  aria-label="Start Date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                />
                <span className="text-xs text-[#A5A8A9]">to</span>
                <input
                  type="date"
                  aria-label="End Date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="flex-1 sm:flex-none min-w-0 px-2.5 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#EDEEEF] focus:outline-none focus:border-[#23B4AC]"
                />
                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#101719] border border-[#303A3D] text-xs text-[#A5A8A9] hover:text-[#EDEEEF]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCSV}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#23B4AC] hover:bg-[#1D9B94] text-[#060809] text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                Download CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#2C2617] hover:bg-[#3A321E] border border-[#C9A146]/45 text-[#C9A146] text-xs font-semibold"
              >
                <FileText className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          </div>

          {/* Asymmetrical Telemetry Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-[#172124] rounded-xl border border-[#303A3D] p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">
                  Verified Resolution Rate
                </p>
                <p className="text-4xl font-bold text-[#23B4AC] mt-1">
                  {ov.resolutionRate ?? 0}%
                </p>
                <p className="text-xs text-[#A5A8A9] mt-1">
                  {ov.resolvedReports ?? 0} of {ov.totalReports ?? 0} incidents closed
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Avg TAT</p>
                <p className="text-2xl font-mono font-bold text-[#EDEEEF] mt-1">
                  {ov.avgResolutionHours ?? 0}h
                </p>
              </div>
            </div>

            <div className="lg:col-span-4 bg-[#101719] rounded-xl border border-[#303A3D] p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase text-[#C9A146]">Open Queue</p>
                <p className="text-3xl font-bold text-[#C9A146] mt-1">
                  {(ov.pendingReports ?? 0) + (ov.inProgressReports ?? 0)}
                </p>
              </div>
              <div className="text-right text-xs font-mono text-[#A5A8A9]">
                <p>{ov.unassignedCount ?? 0} unassigned</p>
                <p className="mt-1">{ov.inProgressReports ?? 0} in progress</p>
              </div>
            </div>

            <div className="lg:col-span-3 bg-[#101719] rounded-xl border border-[#303A3D] p-5">
              <p className="text-[11px] font-mono uppercase text-[#A5A8A9]">Spatial Hotspots</p>
              <p className="text-3xl font-bold text-[#EDEEEF] mt-1">
                {data?.hotspots?.length ?? 0}
              </p>
              <p className="text-xs text-[#A5A8A9] mt-1">High-density Bhopal clusters</p>
            </div>
          </div>

          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
            <h2 className="text-sm font-bold text-[#EDEEEF] mb-1">
              {trendMode === 'monthly' ? 'Monthly' : 'Daily'} Reported vs Resolved Trend
            </h2>
            <p className="text-xs text-[#A5A8A9] mb-4">Live MongoDB aggregation timeline</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={
                    trendMode === 'monthly' ? data?.monthlyTrends || [] : data?.dailyTrends || []
                  }
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#303A3D" />
                  <XAxis
                    dataKey={trendMode === 'monthly' ? 'label' : 'date'}
                    tick={{ fontSize: 11, fill: '#A5A8A9' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#A5A8A9' }} allowDecimals={false} />
                  <Tooltip contentStyle={DARK_TOOLTIP} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#A5A8A9' }} />
                  <Line
                    type="monotone"
                    dataKey="reported"
                    name="Reported"
                    stroke="#C9A146"
                    strokeWidth={2.5}
                  />
                  <Line
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#23B4AC"
                    strokeWidth={2.5}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <h2 className="text-sm font-bold text-[#EDEEEF] mb-1">Category-wise Complaint Statistics</h2>
              <p className="text-xs text-[#A5A8A9] mb-4">Total reported vs resolved per civic category</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.byCategory || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#303A3D" />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 10, fill: '#A5A8A9' }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      height={50}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#A5A8A9' }} allowDecimals={false} />
                    <Tooltip contentStyle={DARK_TOOLTIP} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="total" name="Total" fill="#C9A146" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#23B4AC" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
              <h2 className="text-sm font-bold text-[#EDEEEF] mb-1">Pending Complaint Aging</h2>
              <p className="text-xs text-[#A5A8A9] mb-4">Open complaints grouped by duration</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.pendingAnalysis || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#303A3D" />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: '#A5A8A9' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#A5A8A9' }} allowDecimals={false} />
                    <Tooltip contentStyle={DARK_TOOLTIP} />
                    <Bar dataKey="count" name="Open Reports" fill="#C9A146" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-[#172124] rounded-xl border border-[#303A3D] p-5">
            <h2 className="text-sm font-bold text-[#EDEEEF] mb-1">Area-wise Distribution (Bhopal)</h2>
            <p className="text-xs text-[#A5A8A9] mb-4">Total vs high-priority density</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.byArea || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#303A3D" />
                  <XAxis
                    dataKey="area"
                    tick={{ fontSize: 10, fill: '#A5A8A9' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={50}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#A5A8A9' }} allowDecimals={false} />
                  <Tooltip contentStyle={DARK_TOOLTIP} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="total" name="Total" fill="#2C4348" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="highPriority"
                    name="High/Critical"
                    fill="#C9A146"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[#172124] rounded-xl border border-[#303A3D] overflow-hidden">
            <div className="px-6 py-4 bg-[#101719] border-b border-[#303A3D]">
              <h2 className="text-sm font-bold text-[#EDEEEF]">Department-wise SLA Report</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#303A3D] text-[10px] font-mono uppercase tracking-wider text-[#A5A8A9]">
                    <th className="py-3 px-5">Department</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Open</th>
                    <th className="py-3 px-4">Resolved</th>
                    <th className="py-3 px-4">Resolution %</th>
                    <th className="py-3 px-5">Avg TAT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#303A3D]/60 text-sm">
                  {(data?.departmentPerformance || []).map((d) => (
                    <tr key={d._id}>
                      <td className="py-3 px-5 font-semibold text-[#EDEEEF]">{d.name}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#23B4AC]">{d.code}</td>
                      <td className="py-3 px-4 font-mono">{d.total}</td>
                      <td className="py-3 px-4 font-mono text-[#C9A146]">{d.open}</td>
                      <td className="py-3 px-4 font-mono text-[#23B4AC] font-semibold">
                        {d.resolved}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold">{d.resolutionRate}%</td>
                      <td className="py-3 px-5 font-mono text-[#A5A8A9]">
                        {d.avgResolutionHours} hrs
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
