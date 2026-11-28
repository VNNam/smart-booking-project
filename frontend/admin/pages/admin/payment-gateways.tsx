import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import AdminHeader from '../../components/AdminHeader';
import { withAuth } from '../../components/withAuth';
import { AuthManager } from '../../lib/auth';

interface PaymentGatewayConfig {
    code: 'MOMO' | 'VNPAY' | 'PREPAID_WALLET' | 'CASH_ON_ARRIVAL';
    name: string;
    provider: string;
    category: 'ONLINE_GATEWAY' | 'INTERNAL_WALLET' | 'OFFLINE_COUNTER';
    isEnabled: boolean;
    reasonCode: 'NORMAL' | 'PROVIDER_OUTAGE' | 'CONTRACT_EXPIRED' | 'MAINTENANCE' | 'MANUAL_DISABLED';
    maintenanceMessage: string;
    contractExpiresAt: string | null;
    updatedBy: string;
    updatedAt: string;
}

interface PaymentGatewayAuditLog {
    id: string;
    gatewayCode: string;
    gatewayName: string;
    previousState: boolean;
    newState: boolean;
    reasonCode: string;
    note: string;
    actorName: string;
    timestamp: string;
}

const REASON_LABELS: Record<string, string> = {
    NORMAL: 'Hoạt động bình thường',
    PROVIDER_OUTAGE: 'Sự cố từ nhà cung cấp',
    CONTRACT_EXPIRED: 'Hết hạn hợp đồng đối tác',
    MAINTENANCE: 'Bảo trì kỹ thuật định kỳ',
    MANUAL_DISABLED: 'Tạm đóng chủ động theo vận hành',
};

const DEFAULT_MSG_BY_REASON: Record<string, string> = {
    PROVIDER_OUTAGE: 'Cổng thanh toán đang tạm gián đoạn do sự cố từ nhà cung cấp. Quý khách vui lòng chọn phương thức khác.',
    CONTRACT_EXPIRED: 'Cổng thanh toán tạm ngưng phục vụ do đang gia hạn hợp đồng đối tác. Quý khách vui lòng chọn phương thức khác.',
    MAINTENANCE: 'Cổng thanh toán đang bảo trì kỹ thuật nâng cấp. Quý khách vui lòng chọn phương thức khác.',
    MANUAL_DISABLED: 'Cổng thanh toán hiện đang tạm đóng. Quý khách vui lòng chọn phương thức khác.',
};

function PaymentGatewaysPage() {
    const [gateways, setGateways] = useState<PaymentGatewayConfig[]>([]);
    const [auditLogs, setAuditLogs] = useState<PaymentGatewayAuditLog[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [toast, setToast] = useState<string | null>(null);

    // Modal đóng cổng / chỉnh sửa thông tin cổng
    const [selectedGw, setSelectedGw] = useState<PaymentGatewayConfig | null>(null);
    const [modalAction, setModalAction] = useState<'DISABLE' | 'EDIT'>('DISABLE');
    const [reasonCode, setReasonCode] = useState<string>('PROVIDER_OUTAGE');
    const [maintenanceMessage, setMaintenanceMessage] = useState<string>(DEFAULT_MSG_BY_REASON.PROVIDER_OUTAGE);
    const [contractExpiresAt, setContractExpiresAt] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);

    const loadGateways = async () => {
        try {
            const res = await fetch('/api/admin/payment-gateways');
            const json = await res.json();
            if (res.ok && json.success) {
                setGateways(json.gateways || []);
                setAuditLogs(json.auditLogs || []);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadGateways();
    }, []);

    const showToast = (msg: string) => {
        setToast(msg);
        setTimeout(() => setToast(null), 5000);
    };

    const openDisableModal = (gw: PaymentGatewayConfig) => {
        setSelectedGw(gw);
        setModalAction('DISABLE');
        setReasonCode('PROVIDER_OUTAGE');
        setMaintenanceMessage(DEFAULT_MSG_BY_REASON.PROVIDER_OUTAGE);
        setContractExpiresAt(gw.contractExpiresAt || '');
    };

    const openEditModal = (gw: PaymentGatewayConfig) => {
        setSelectedGw(gw);
        setModalAction('EDIT');
        setReasonCode(gw.reasonCode === 'NORMAL' ? 'MAINTENANCE' : gw.reasonCode);
        setMaintenanceMessage(gw.maintenanceMessage || '');
        setContractExpiresAt(gw.contractExpiresAt || '');
    };

    const handleEnableGateway = async (gw: PaymentGatewayConfig) => {
        const actor = AuthManager.getUser()?.fullName || 'Quản trị viên';
        const res = await fetch('/api/admin/payment-gateways', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                code: gw.code,
                isEnabled: true,
                reasonCode: 'NORMAL',
                maintenanceMessage: '',
                actorName: actor,
            }),
        });
        const json = await res.json();
        if (res.ok && json.success) {
            setGateways(json.gateways);
            setAuditLogs(json.auditLogs);
            showToast(json.message);
        }
    };

    const handleSubmitModal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedGw) return;
        setSubmitting(true);
        try {
            const actor = AuthManager.getUser()?.fullName || 'Quản trị viên';
            const res = await fetch('/api/admin/payment-gateways', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: selectedGw.code,
                    isEnabled: modalAction === 'DISABLE' ? false : selectedGw.isEnabled,
                    reasonCode: modalAction === 'DISABLE' ? reasonCode : selectedGw.reasonCode,
                    maintenanceMessage,
                    contractExpiresAt: contractExpiresAt || null,
                    actorName: actor,
                }),
            });
            const json = await res.json();
            if (res.ok && json.success) {
                setGateways(json.gateways);
                setAuditLogs(json.auditLogs);
                setSelectedGw(null);
                showToast(json.message);
            }
        } finally {
            setSubmitting(false);
        }
    };

    const enabledCount = gateways.filter((g) => g.isEnabled).length;
    const disabledCount = gateways.filter((g) => !g.isEnabled).length;
    const onlineEnabledCount = gateways.filter(
        (g) => g.category === 'ONLINE_GATEWAY' && g.isEnabled
    ).length;

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
            <Head>
                <title>Quản Lý Đóng/Mở Cổng Thanh Toán | Smart Meeting Room Admin</title>
            </Head>

            <AdminHeader />

            <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
                {toast && (
                    <div className="p-4 rounded-xl bg-slate-900 border border-emerald-500/50 text-emerald-300 text-xs font-semibold shadow-lg flex items-center justify-between">
                        <span>🔔 {toast}</span>
                        <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white px-2">
                            ✕
                        </button>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl font-bold text-white tracking-tight">
                            🔌 Quản Lý Đóng / Mở Cổng Thanh Toán Tích Hợp (Kill-Switch)
                        </h1>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Bật/tắt tức thì các kênh thanh toán khi có sự cố nhà cung cấp, bảo trì hoặc hết hạn hợp đồng — đồng bộ thời gian thực sang Site Khách hàng & chặn ở tầng API Server
                        </p>
                    </div>
                </div>

                {/* Warning if all online gateways are closed */}
                {!loading && onlineEnabledCount === 0 && (
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center space-x-2">
                        <span className="text-lg">🚨</span>
                        <span>
                            CẢNH BÁO VẬN HÀNH: Tất cả các cổng thanh toán trực tuyến (MoMo, VNPAY) hiện đang TẠM ĐÓNG! Khách hàng sẽ không thể nạp ví hoặc thanh toán trực tuyến cho đến khi mở lại ít nhất 1 cổng.
                        </span>
                    </div>
                )}

                {/* KPI Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                        <span className="text-[11px] text-slate-400 font-semibold uppercase">Tổng Cổng Tích Hợp</span>
                        <p className="text-2xl font-bold text-white mt-1">{gateways.length} kênh</p>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                        <span className="text-[11px] text-slate-400 font-semibold uppercase">Đang Hoạt Động</span>
                        <p className="text-2xl font-bold text-emerald-400 mt-1">{enabledCount} cổng</p>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                        <span className="text-[11px] text-slate-400 font-semibold uppercase">Đang Tạm Đóng</span>
                        <p className={`text-2xl font-bold mt-1 ${disabledCount > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                            {disabledCount} cổng
                        </p>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                        <span className="text-[11px] text-slate-400 font-semibold uppercase">Nhật Ký Kiểm Toán</span>
                        <p className="text-2xl font-bold text-sky-400 mt-1">{auditLogs.length} bản ghi</p>
                    </div>
                </div>

                {/* Gateway Control Cards */}
                {loading ? (
                    <div className="text-center py-12 text-xs text-slate-400">Đang tải cấu hình cổng thanh toán...</div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {gateways.map((gw) => (
                            <div
                                key={gw.code}
                                className={`bg-slate-900 border rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-xl transition ${
                                    gw.isEnabled
                                        ? 'border-slate-800 hover:border-emerald-500/40'
                                        : 'border-rose-500/40 bg-rose-950/10'
                                }`}
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center space-x-2">
                                                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-sky-400">
                                                    {gw.code}
                                                </span>
                                                <span className="text-[10px] text-slate-400">{gw.provider}</span>
                                            </div>
                                            <h2 className="text-base font-bold text-white mt-1.5">{gw.name}</h2>
                                        </div>

                                        <span
                                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${
                                                gw.isEnabled
                                                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                                    : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                                            }`}
                                        >
                                            {gw.isEnabled ? '🟢 ĐANG MỞ' : '🔴 ĐANG TẠM ĐÓNG'}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-800">
                                        <div>
                                            <span className="text-slate-400">Trạng thái lý do:</span>
                                            <div className="font-semibold text-slate-200 mt-0.5">
                                                {REASON_LABELS[gw.reasonCode] || gw.reasonCode}
                                            </div>
                                        </div>
                                        <div>
                                            <span className="text-slate-400">Hạn hợp đồng đối tác:</span>
                                            <div className="font-mono font-semibold text-slate-200 mt-0.5">
                                                {gw.contractExpiresAt || 'Nội bộ (Không giới hạn)'}
                                            </div>
                                        </div>
                                    </div>

                                    {!gw.isEnabled && gw.maintenanceMessage && (
                                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200">
                                            <div className="text-[10px] font-bold text-rose-400 uppercase mb-0.5">
                                                Thông báo đang hiển thị cho khách hàng:
                                            </div>
                                            {gw.maintenanceMessage}
                                        </div>
                                    )}

                                    <div className="text-[11px] text-slate-500">
                                        Cập nhật gần nhất bởi <strong className="text-slate-300">{gw.updatedBy}</strong> lúc{' '}
                                        {new Date(gw.updatedAt).toLocaleString('vi-VN')}
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                                    <button
                                        onClick={() => openEditModal(gw)}
                                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
                                    >
                                        ✏️ Hạn Hợp Đồng / Ghi Chú
                                    </button>
                                    {gw.isEnabled ? (
                                        <button
                                            onClick={() => openDisableModal(gw)}
                                            className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500 hover:text-white border border-rose-500/40 text-rose-300 text-xs font-bold transition"
                                        >
                                            🔒 Tạm Đóng Cổng
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => handleEnableGateway(gw)}
                                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-md shadow-emerald-500/20 transition"
                                        >
                                            🔓 Mở Lại Cổng Ngay
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Audit Log Table */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl">
                    <div>
                        <h3 className="text-sm font-bold text-white">📜 Nhật Ký Kiểm Toán Đóng / Mở Cổng Thanh Toán (Audit Trail)</h3>
                        <p className="text-xs text-slate-400">Lưu vết bất biến mọi thao tác đóng/mở cổng phục vụ đối soát và kiểm toán vận hành</p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-slate-800 text-slate-400">
                                    <th className="pb-3 font-semibold">Thời Gian</th>
                                    <th className="pb-3 font-semibold">Cổng Thanh Toán</th>
                                    <th className="pb-3 font-semibold">Thay Đổi Trạng Thái</th>
                                    <th className="pb-3 font-semibold">Lý Do / Ghi Chú</th>
                                    <th className="pb-3 font-semibold">Người Thực Hiện</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/60">
                                {auditLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-800/30">
                                        <td className="py-3 font-mono text-slate-400 whitespace-nowrap">
                                            {new Date(log.timestamp).toLocaleString('vi-VN')}
                                        </td>
                                        <td className="py-3 font-bold text-white whitespace-nowrap">
                                            {log.gatewayName}{' '}
                                            <span className="text-[10px] font-mono text-sky-400">({log.gatewayCode})</span>
                                        </td>
                                        <td className="py-3 whitespace-nowrap">
                                            <span
                                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                    log.newState
                                                        ? 'bg-emerald-500/20 text-emerald-400'
                                                        : 'bg-rose-500/20 text-rose-400'
                                                }`}
                                            >
                                                {log.previousState ? 'MỞ' : 'ĐÓNG'} → {log.newState ? '🟢 MỞ' : '🔴 ĐÓNG'}
                                            </span>
                                        </td>
                                        <td className="py-3 text-slate-300">{log.note}</td>
                                        <td className="py-3 text-slate-300 font-medium whitespace-nowrap">{log.actorName}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>

            {/* Confirmation Modal for Disabling / Editing Gateway */}
            {selectedGw && (
                <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <h2 className="text-base font-bold text-white">
                                {modalAction === 'DISABLE'
                                    ? `🔒 Xác Nhận Tạm Đóng Cổng [${selectedGw.name}]`
                                    : `✏️ Cập Nhật Thông Tin Cổng [${selectedGw.name}]`}
                            </h2>
                            <button
                                onClick={() => setSelectedGw(null)}
                                className="text-slate-400 hover:text-white font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSubmitModal} className="space-y-4 text-xs">
                            {modalAction === 'DISABLE' && (
                                <>
                                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300">
                                        ⚠️ Khi tạm đóng, khách hàng sẽ không thể chọn cổng này cho giao dịch mới. Các đơn đã thanh toán trước đó và đối soát kế toán vẫn hoạt động bình thường.
                                    </div>
                                    <div>
                                        <label className="block font-semibold text-slate-300 mb-1">
                                            Lý do đóng cổng *
                                        </label>
                                        <select
                                            value={reasonCode}
                                            onChange={(e) => {
                                                setReasonCode(e.target.value);
                                                setMaintenanceMessage(DEFAULT_MSG_BY_REASON[e.target.value] || '');
                                            }}
                                            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-white"
                                        >
                                            <option value="PROVIDER_OUTAGE">🚨 Sự cố từ nhà cung cấp</option>
                                            <option value="CONTRACT_EXPIRED">📄 Hết hạn hợp đồng đối tác</option>
                                            <option value="MAINTENANCE">🛠️ Bảo trì kỹ thuật định kỳ</option>
                                            <option value="MANUAL_DISABLED">🔒 Tạm đóng chủ động theo vận hành</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block font-semibold text-slate-300 mb-1">
                                            Thông báo hiển thị cho khách hàng *
                                        </label>
                                        <textarea
                                            required
                                            rows={3}
                                            value={maintenanceMessage}
                                            onChange={(e) => setMaintenanceMessage(e.target.value)}
                                            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-white"
                                        />
                                    </div>
                                </>
                            )}

                            <div>
                                <label className="block font-semibold text-slate-300 mb-1">
                                    Ngày hết hạn hợp đồng đối tác (tùy chọn)
                                </label>
                                <input
                                    type="date"
                                    value={contractExpiresAt}
                                    onChange={(e) => setContractExpiresAt(e.target.value)}
                                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-white"
                                />
                            </div>

                            <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedGw(null)}
                                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className={`px-5 py-2 rounded-xl font-bold transition ${
                                        modalAction === 'DISABLE'
                                            ? 'bg-rose-500 hover:bg-rose-400 text-white'
                                            : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                    }`}
                                >
                                    {submitting
                                        ? 'Đang lưu...'
                                        : modalAction === 'DISABLE'
                                        ? 'Xác Nhận Đóng Cổng'
                                        : 'Lưu Thay Đổi'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default withAuth(PaymentGatewaysPage, ['ADMIN']);
