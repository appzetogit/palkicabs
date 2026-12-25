import React, { useEffect, useState } from 'react';
import { 
  IndianRupee, 
  
  TrendingDown, 
  Download, 
  Search, 
  Filter, 
  MoreHorizontal, 
  CheckCircle2, 
  
  AlertCircle,
  Briefcase,
  BarChart4,
  Wallet,
  ShieldCheck
} from 'lucide-react';

import { useNavigate } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import Pager, { usePagedList } from '../../components/Pager';

const Finance = () => {

  const { rows, paginator, page, setPage } = usePagedList(adminService.getWithdrawals);
  const [dashboard, setDashboard] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    adminService.getDashboardData()
      .then((response) => setDashboard(response?.data || null))
      .catch((error) => console.error('Failed to load finance totals', error));
  }, []);

  const totals = dashboard?.overallEarnings;
  const pending = dashboard?.pendingPayouts;
  // A dash until the figures arrive: an invented or zero amount would be read as real.
  const rupees = (value) => (value === undefined ? '—' : `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
  const share = (part) => (totals?.total ? Math.round((part / totals.total) * 100) : 0);
  const chart = totals?.chart || [];
  const chartMax = Math.max(1, ...chart.map((month) => month.amount));
  const cards = [
    { label: 'Total Ride Value', value: rupees(totals?.total), note: 'All completed rides' },
    { label: 'Platform Commission', value: rupees(totals?.admin_commission), note: `${share(totals?.admin_commission)}% of ride value` },
    { label: 'Driver Earnings', value: rupees(totals?.driver_earnings), note: `${share(totals?.driver_earnings)}% of ride value` },
    { label: 'Pending Payouts', value: rupees(pending?.amount), note: `${pending?.count ?? 0} requests unprocessed` },
  ];
  const settlements = rows.map((w) => ({
    id: w.transactionId || `#WTH-${String(w._id).slice(-6)}`,
    driver: w.driver_id?.name || 'Unknown Driver',
    amount: `₹${w.amount || 0}`,
    method: w.payment_method || 'Bank Transfer',
    status: w.status ? w.status.charAt(0).toUpperCase() + w.status.slice(1) : 'Pending',
    date: w.createdAt ? new Date(w.createdAt).toLocaleDateString() : 'N/A',
  }));


  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Financial Management</h1>
          <p className="text-gray-400 font-bold text-[11px] mt-1 uppercase tracking-widest leading-none">Net Revenue, Commissions & Payouts</p>
        </div>
        <div className="flex items-center gap-3">
           <button type="button" onClick={() => navigate('/admin/reports/finance')} className="bg-gray-50 border border-gray-200 text-gray-600 px-4 py-2 rounded-lg text-[13px] font-bold hover:bg-gray-100 flex items-center gap-2">
             <Download size={16} /> Tax Reports
           </button>
           <button type="button" onClick={() => navigate('/admin/drivers/wallet/withdrawals')} className="bg-black text-white px-4 py-2 rounded-lg text-[13px] font-bold hover:opacity-80 flex items-center gap-2">
             <Wallet size={16} /> Process Payouts
           </button>
        </div>
      </div>

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-4 gap-6">
         {cards.map((card) => (
            <div key={card.label} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
               <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{card.label}</p>
               <p className="text-3xl font-black text-gray-900 mt-2 tracking-tight">{card.value}</p>
               <p className="text-[11px] font-bold text-gray-400 mt-2">{card.note}</p>
            </div>
         ))}
      </div>

      <div className="grid grid-cols-3 gap-8">
         {/* Monthly Trend Chart Placeholder */}
         <div className="col-span-2 bg-white rounded-2xl border border-gray-100 p-8 shadow-sm">
            <div className="flex items-center justify-between mb-8">
               <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <BarChart4 size={20} className="text-primary" /> Revenue Trending
               </h3>
               <span className="text-[11px] font-bold text-gray-400">Last 4 months</span>
            </div>
            <div className="h-64 w-full flex items-end gap-3 px-4">
               {chart.map((month, i) => (
                  <div key={month.label} className="flex-1 h-full flex flex-col items-center justify-end gap-2" title={rupees(month.amount)}>
                     <span className="text-[10px] font-bold text-gray-500">{rupees(month.amount)}</span>
                     <div
                        className={`w-full rounded-t-lg ${i === chart.length - 1 ? 'bg-primary' : 'bg-gray-200'}`}
                        style={{ height: `${(month.amount / chartMax) * 80}%` }}
                     ></div>
                     <span className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter">{month.label}</span>
                  </div>
               ))}
            </div>
         </div>

         {/* Payout Channels Breakdown */}
         <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm flex flex-col justify-between">
            <div>
               <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                 <ShieldCheck size={20} className="text-green-500" /> Ride Payments
               </h3>
               <div className="space-y-6">
                  {[
                    { label: 'Cash', value: share(totals?.by_cash), color: 'bg-orange-500' },
                    { label: 'Online', value: share(totals?.by_card), color: 'bg-primary' },
                  ].map((chan, i) => (
                    <div key={i} className="space-y-2">
                       <div className="flex justify-between text-[11px] font-bold">
                          <span className="text-gray-500">{chan.label}</span>
                          <span className="text-gray-900">{chan.value}%</span>
                       </div>
                       <div className="h-1.5 w-full bg-gray-50 rounded-full overflow-hidden">
                          <div className={`${chan.color} h-full rounded-full`} style={{ width: `${chan.value}%` }}></div>
                       </div>
                    </div>
                  ))}
               </div>
            </div>
         </div>
      </div>

      {/* Recent Settlements Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
         <div className="p-6 border-b border-gray-50 flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-900">Recent Settlements</h3>
            <button type="button" onClick={() => navigate('/admin/reports/finance')} className="text-[11px] font-black text-primary uppercase tracking-widest hover:underline">Full Statement</button>
         </div>
         <table className="w-full text-left">
            <thead>
               <tr className="bg-gray-50/50 text-[10px] font-black text-gray-400 uppercase border-b border-gray-50">
                  <th className="px-6 py-4">Transaction ID</th>
                  <th className="px-6 py-4">Driver</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4 text-center">Status</th>
                  <th className="px-6 py-4 text-right">Processed On</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
               {settlements.map((st, i) => (
                  <tr key={i} className="hover:bg-gray-50/50 transition-all cursor-pointer">
                     <td className="px-6 py-4 text-[12px] font-bold text-gray-900">{st.id}</td>
                     <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                           <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[9px] font-black text-gray-500 uppercase">{st.driver[0]}</div>
                           <span className="text-[12px] font-bold text-gray-700">{st.driver}</span>
                        </div>
                     </td>
                     <td className="px-6 py-4 text-[13px] font-black text-gray-900">{st.amount}</td>
                     <td className="px-6 py-4">
                        <div className="flex justify-center">
                           <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              st.status === 'Completed' ? 'bg-green-50 text-green-600 border-green-100' :
                              st.status === 'Pending' ? 'bg-orange-50 text-orange-600 border-orange-100' : 'bg-red-50 text-red-600 border-red-100'
                           }`}>
                              {st.status}
                           </span>
                        </div>
                     </td>
                     <td className="px-6 py-4 text-right text-[11px] font-bold text-gray-400">{st.date}</td>
                  </tr>
               ))}
            </tbody>
         </table>
            <Pager paginator={paginator} page={page} setPage={setPage} />
      </div>
    </div>
  );
};

export default Finance;
