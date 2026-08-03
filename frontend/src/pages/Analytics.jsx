import React, { useState, useEffect, useCallback, useRef } from 'react';
import './CSS/Analytics.css';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
    CategoryScale, LinearScale, PointElement, LineElement,
    BarElement, ArcElement, Title, Tooltip, Legend, Filler
);

const API = 'http://localhost:4000';

// ── Syntax-highlight a MongoDB pipeline to HTML ──────────────────────────────
const highlightPipeline = (pipeline) => {
    const json = JSON.stringify(pipeline, null, 2);
    return json
        .replace(/("\\$[^"]+")(\s*:)/g, '<span class="ql-op">$1</span>$2')
        .replace(/"([^$"][^"]*)"(\s*:)/g, '<span class="ql-key">"$1"</span>$2')
        .replace(/:\s*("(?:[^"\\]|\\.)*")/g, ': <span class="ql-string">$1</span>')
        .replace(/:\s*(-?\d+\.?\d*)/g, ': <span class="ql-num">$1</span>')
        .replace(/([{}[\],])/g, '<span class="ql-punct">$1</span>');
};

// ── Chart defaults (dark theme) ───────────────────────────────────────────────
const CHART_DEFAULTS = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
        legend: {
            labels: {
                color: '#64748b',
                font: { family: 'Inter', size: 12 },
                padding: 16,
                boxWidth: 10,
                boxHeight: 10,
            },
        },
        tooltip: {
            backgroundColor: 'rgba(10,12,20,0.95)',
            borderColor: 'rgba(124,58,237,0.3)',
            borderWidth: 1,
            titleColor: '#c4b5fd',
            bodyColor: '#94a3b8',
            padding: 12,
            cornerRadius: 10,
            titleFont: { family: 'Inter', weight: '700', size: 13 },
            bodyFont: { family: 'Inter', size: 12 },
        },
    },
    scales: {
        x: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: { color: '#475569', font: { family: 'Inter', size: 11 } },
        },
        y: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: { color: '#475569', font: { family: 'Inter', size: 11 } },
        },
    },
};

const CATEGORY_COLORS = {
    women: { bg: 'rgba(244, 114, 182, 0.8)', border: '#f472b6' },
    men:   { bg: 'rgba(96, 165, 250, 0.8)',  border: '#60a5fa' },
    kid:   { bg: 'rgba(52, 211, 153, 0.8)',  border: '#34d399' },
};

const QUERY_LABELS = {
    overview:          'KPI Overview',
    'revenue-over-time': 'Revenue Timeline',
    'sales-by-category': 'Category Sales',
    'top-products':    'Top Products',
    'user-signups':    'User Signups',
    'cart-analysis':   'Cart Analysis',
};

// ── Main Component ────────────────────────────────────────────────────────────
const Analytics = () => {
    const [overview, setOverview]       = useState(null);
    const [revenueData, setRevenueData] = useState(null);
    const [categoryData, setCategoryData] = useState(null);
    const [topProducts, setTopProducts] = useState(null);
    const [userSignups, setUserSignups] = useState(null);
    const [cartAnalysis, setCartAnalysis] = useState(null);

    const [pipelines, setPipelines]     = useState({});
    const [activeQuery, setActiveQuery] = useState('revenue-over-time');
    const [loading, setLoading]         = useState(true);
    const [refreshing, setRefreshing]   = useState(false);
    const [seeding, setSeeding]         = useState(false);
    const [toast, setToast]             = useState(null);
    const toastTimer = useRef(null);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 4000);
    };

    const fetchAll = useCallback(async () => {
        setRefreshing(true);
        try {
            const endpoints = [
                'overview', 'revenue-over-time', 'sales-by-category',
                'top-products', 'user-signups', 'cart-analysis'
            ];
            const results = await Promise.all(
                endpoints.map(e => fetch(`${API}/analytics/${e}`).then(r => r.json()))
            );

            const [ov, rev, cat, top, usr, cart] = results;
            setOverview(ov);
            setRevenueData(rev);
            setCategoryData(cat);
            setTopProducts(top);
            setUserSignups(usr);
            setCartAnalysis(cart);
            setPipelines({
                overview:            ov.pipeline,
                'revenue-over-time': rev.pipeline,
                'sales-by-category': cat.pipeline,
                'top-products':      top.pipeline,
                'user-signups':      usr.pipeline,
                'cart-analysis':     cart.pipeline,
            });
        } catch (err) {
            showToast('Failed to connect to backend. Is the server running?', 'error');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
        return () => clearTimeout(toastTimer.current);
    }, [fetchAll]);

    const handleSeed = async () => {
        setSeeding(true);
        try {
            const res = await fetch(`${API}/analytics/seed`, { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                showToast(`✓ ${data.message}`, 'success');
                await fetchAll();
            } else {
                showToast(`Seed failed: ${data.error}`, 'error');
            }
        } catch (err) {
            showToast('Seed failed — check backend connection.', 'error');
        } finally {
            setSeeding(false);
        }
    };

    // ── Chart data builders ──────────────────────────────────────────────────
    const revenueChartData = revenueData ? {
        labels: revenueData.data.map(d => {
            const dt = new Date(d.date);
            return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }),
        datasets: [
            {
                label: 'Revenue ($)',
                data: revenueData.data.map(d => Math.round(d.revenue * 100) / 100),
                borderColor: '#7c3aed',
                backgroundColor: 'rgba(124, 58, 237, 0.08)',
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#7c3aed',
                pointRadius: 3,
                pointHoverRadius: 6,
                borderWidth: 2,
            },
            {
                label: 'Orders',
                data: revenueData.data.map(d => d.orders),
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.05)',
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#10b981',
                pointRadius: 3,
                pointHoverRadius: 6,
                borderWidth: 2,
                yAxisID: 'y1',
            },
        ],
    } : null;

    const revenueChartOptions = {
        ...CHART_DEFAULTS,
        interaction: { mode: 'index', intersect: false },
        scales: {
            ...CHART_DEFAULTS.scales,
            x: {
                ...CHART_DEFAULTS.scales.x,
                ticks: {
                    ...CHART_DEFAULTS.scales.x.ticks,
                    maxTicksLimit: 10,
                    maxRotation: 0,
                },
            },
            y: {
                ...CHART_DEFAULTS.scales.y,
                position: 'left',
                ticks: {
                    ...CHART_DEFAULTS.scales.y.ticks,
                    callback: v => `$${v}`,
                },
            },
            y1: {
                ...CHART_DEFAULTS.scales.y,
                position: 'right',
                grid: { drawOnChartArea: false },
                ticks: { ...CHART_DEFAULTS.scales.y.ticks },
            },
        },
    };

    const categoryChartData = categoryData ? {
        labels: categoryData.data.map(d => d._id.charAt(0).toUpperCase() + d._id.slice(1)),
        datasets: [{
            data: categoryData.data.map(d => Math.round(d.revenue)),
            backgroundColor: categoryData.data.map(d => CATEGORY_COLORS[d._id]?.bg || 'rgba(100,116,139,0.7)'),
            borderColor: categoryData.data.map(d => CATEGORY_COLORS[d._id]?.border || '#64748b'),
            borderWidth: 2,
            hoverOffset: 8,
        }],
    } : null;

    const categoryChartOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            ...CHART_DEFAULTS.plugins,
            legend: {
                ...CHART_DEFAULTS.plugins.legend,
                position: 'bottom',
            },
            tooltip: {
                ...CHART_DEFAULTS.plugins.tooltip,
                callbacks: {
                    label: ctx => ` $${ctx.parsed.toLocaleString()} revenue`,
                },
            },
        },
        cutout: '68%',
    };

    const topProductsData = topProducts ? {
        labels: topProducts.data.map(d => `#${d._id}`),
        datasets: [{
            label: 'Units Sold',
            data: topProducts.data.map(d => d.units),
            backgroundColor: topProducts.data.map((d, i) => {
                const colors = ['#7c3aed','#6d28d9','#5b21b6','#4c1d95','#3730a3','#1e40af','#1e3a8a','#1d4ed8','#2563eb','#3b82f6'];
                return colors[i] || '#7c3aed';
            }),
            borderColor: 'transparent',
            borderRadius: 6,
        }],
    } : null;

    const topProductsOptions = {
        ...CHART_DEFAULTS,
        indexAxis: 'y',
        plugins: {
            ...CHART_DEFAULTS.plugins,
            legend: { display: false },
            tooltip: {
                ...CHART_DEFAULTS.plugins.tooltip,
                callbacks: {
                    title: ctx => `Product ID: ${ctx[0].label}`,
                    label: ctx => ` ${ctx.parsed.x} units sold`,
                    afterLabel: ctx => {
                        const item = topProducts?.data[ctx.dataIndex];
                        return item ? ` Revenue: $${Math.round(item.revenue)}` : '';
                    },
                },
            },
        },
        scales: {
            x: { ...CHART_DEFAULTS.scales.x, ticks: { ...CHART_DEFAULTS.scales.x.ticks } },
            y: { ...CHART_DEFAULTS.scales.y, ticks: { ...CHART_DEFAULTS.scales.y.ticks, font: { family: 'JetBrains Mono', size: 11 } } },
        },
    };

    const signupsChartData = userSignups ? {
        labels: userSignups.data.map(d => {
            const dt = new Date(d.date);
            return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }),
        datasets: [{
            label: 'New Users',
            data: userSignups.data.map(d => d.signups),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#3b82f6',
            pointRadius: 3,
            pointHoverRadius: 6,
            borderWidth: 2,
        }],
    } : null;

    const signupsOptions = {
        ...CHART_DEFAULTS,
        plugins: {
            ...CHART_DEFAULTS.plugins,
            legend: { display: false },
        },
        scales: {
            ...CHART_DEFAULTS.scales,
            x: { ...CHART_DEFAULTS.scales.x, ticks: { ...CHART_DEFAULTS.scales.x.ticks, maxTicksLimit: 8, maxRotation: 0 } },
            y: { ...CHART_DEFAULTS.scales.y, ticks: { ...CHART_DEFAULTS.scales.y.ticks, precision: 0 } },
        },
    };

    // ── KPI helpers ──────────────────────────────────────────────────────────
    const fmt = (n, prefix = '') => {
        if (n === undefined || n === null) return '—';
        if (n >= 1000) return `${prefix}${(n / 1000).toFixed(1)}k`;
        return `${prefix}${Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    };

    const maxCartQty = cartAnalysis?.data?.[0]?.totalQuantityInCarts || 1;

    // ── Render ───────────────────────────────────────────────────────────────
    return (
        <div className="analytics-page">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="analytics-header">
                <div className="analytics-header-text">
                    <h1>Analytics Dashboard</h1>
                    <p>
                        Real MongoDB aggregation pipelines against&nbsp;
                        <span>shopease.orders</span>,&nbsp;
                        <span>shopease.users</span>&nbsp;&&nbsp;
                        <span>shopease.pageviews</span>
                    </p>
                </div>
                <div className="analytics-header-actions">
                    <div className="analytics-live-badge">
                        <span className="analytics-live-dot" />
                        Live
                    </div>
                    <button
                        className={`btn-refresh${refreshing ? ' spinning' : ''}`}
                        onClick={fetchAll}
                        disabled={refreshing}
                        id="analytics-refresh-btn"
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M1 4v6h6M23 20v-6h-6" strokeLinecap="round" strokeLinejoin="round"/>
                            <path d="M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                        Refresh
                    </button>
                    <button
                        className="btn-seed"
                        onClick={handleSeed}
                        disabled={seeding}
                        id="analytics-seed-btn"
                        title="Generate 450 realistic orders + 1200 page views over the last 30 days"
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <ellipse cx="12" cy="5" rx="9" ry="3"/>
                            <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" strokeLinecap="round"/>
                            <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" strokeLinecap="round"/>
                        </svg>
                        {seeding ? 'Seeding…' : 'Seed Demo Data'}
                    </button>
                </div>
            </div>

            {/* ── KPI Cards ──────────────────────────────────────────────── */}
            <div className="analytics-kpis">
                {/* Revenue */}
                <div
                    className="kpi-card revenue"
                    onClick={() => setActiveQuery('overview')}
                    id="kpi-revenue"
                >
                    <div className="kpi-icon">💰</div>
                    <div className="kpi-label">Total Revenue</div>
                    {loading
                        ? <div className="kpi-skeleton" />
                        : <div className="kpi-value">${fmt(overview?.totalRevenue)}</div>
                    }
                    <div className="kpi-sub">Last 30 days • all completed orders</div>
                </div>

                {/* Orders */}
                <div
                    className="kpi-card orders"
                    onClick={() => setActiveQuery('overview')}
                    id="kpi-orders"
                >
                    <div className="kpi-icon">📦</div>
                    <div className="kpi-label">Total Orders</div>
                    {loading
                        ? <div className="kpi-skeleton" />
                        : <div className="kpi-value">{fmt(overview?.totalOrders)}</div>
                    }
                    <div className="kpi-sub">Completed orders in database</div>
                </div>

                {/* Users */}
                <div
                    className="kpi-card users"
                    onClick={() => setActiveQuery('user-signups')}
                    id="kpi-users"
                >
                    <div className="kpi-icon">👤</div>
                    <div className="kpi-label">Registered Users</div>
                    {loading
                        ? <div className="kpi-skeleton" />
                        : <div className="kpi-value">{fmt(overview?.totalUsers)}</div>
                    }
                    <div className="kpi-sub">Total users in shopease.users</div>
                </div>

                {/* Avg Order Value */}
                <div
                    className="kpi-card avg"
                    onClick={() => setActiveQuery('overview')}
                    id="kpi-aov"
                >
                    <div className="kpi-icon">📊</div>
                    <div className="kpi-label">Avg Order Value</div>
                    {loading
                        ? <div className="kpi-skeleton" />
                        : <div className="kpi-value">${fmt(overview?.avgOrderValue)}</div>
                    }
                    <div className="kpi-sub">$total / count(orders) via $avg</div>
                </div>
            </div>

            {/* ── Charts Row 1: Revenue (wide) + Category Donut ──────────── */}
            <div className="analytics-charts-grid">
                {/* Revenue over time */}
                <div className="chart-card" onClick={() => setActiveQuery('revenue-over-time')} id="chart-revenue">
                    <div className="chart-card-header">
                        <div>
                            <h3 className="chart-card-title">Revenue & Orders — Last 30 Days</h3>
                            <p className="chart-card-subtitle">Aggregated from shopease.orders by $dateToString</p>
                        </div>
                        <span
                            className={`chart-tag violet${activeQuery === 'revenue-over-time' ? ' active' : ''}`}
                            onClick={() => setActiveQuery('revenue-over-time')}
                        >View Query</span>
                    </div>
                    {revenueChartData
                        ? <Line data={revenueChartData} options={revenueChartOptions} />
                        : <div className="chart-empty">
                            <span className="chart-empty-icon">📈</span>
                            <span className="chart-empty-text">{loading ? 'Loading…' : 'No orders yet — click Seed Demo Data'}</span>
                          </div>
                    }
                </div>

                {/* Category donut */}
                <div className="chart-card" onClick={() => setActiveQuery('sales-by-category')} id="chart-category">
                    <div className="chart-card-header">
                        <div>
                            <h3 className="chart-card-title">Sales by Category</h3>
                            <p className="chart-card-subtitle">$unwind + $group by items.category</p>
                        </div>
                        <span
                            className={`chart-tag green${activeQuery === 'sales-by-category' ? ' active' : ''}`}
                            onClick={() => setActiveQuery('sales-by-category')}
                        >View Query</span>
                    </div>
                    {categoryChartData
                        ? <Doughnut data={categoryChartData} options={categoryChartOptions} />
                        : <div className="chart-empty">
                            <span className="chart-empty-icon">🍩</span>
                            <span className="chart-empty-text">{loading ? 'Loading…' : 'No data yet'}</span>
                          </div>
                    }
                </div>
            </div>

            {/* ── Charts Row 2: Top Products + User Signups ───────────────── */}
            <div className="analytics-charts-row2">
                {/* Top products horizontal bar */}
                <div className="chart-card" onClick={() => setActiveQuery('top-products')} id="chart-products">
                    <div className="chart-card-header">
                        <div>
                            <h3 className="chart-card-title">Top 10 Products by Units Sold</h3>
                            <p className="chart-card-subtitle">$unwind items → $group → $sort → $limit 10</p>
                        </div>
                        <span
                            className={`chart-tag amber${activeQuery === 'top-products' ? ' active' : ''}`}
                            onClick={() => setActiveQuery('top-products')}
                        >View Query</span>
                    </div>
                    {topProductsData
                        ? <Bar data={topProductsData} options={topProductsOptions} />
                        : <div className="chart-empty">
                            <span className="chart-empty-icon">🏆</span>
                            <span className="chart-empty-text">{loading ? 'Loading…' : 'No order data yet'}</span>
                          </div>
                    }
                </div>

                {/* User signups */}
                <div className="chart-card" onClick={() => setActiveQuery('user-signups')} id="chart-signups">
                    <div className="chart-card-header">
                        <div>
                            <h3 className="chart-card-title">New User Signups — 30 Days</h3>
                            <p className="chart-card-subtitle">Aggregate on shopease.users.createdAt</p>
                        </div>
                        <span
                            className={`chart-tag blue${activeQuery === 'user-signups' ? ' active' : ''}`}
                            onClick={() => setActiveQuery('user-signups')}
                        >View Query</span>
                    </div>
                    {signupsChartData
                        ? <Line data={signupsChartData} options={signupsOptions} />
                        : <div className="chart-empty">
                            <span className="chart-empty-icon">👥</span>
                            <span className="chart-empty-text">{loading ? 'Loading…' : 'No signup data'}</span>
                          </div>
                    }
                </div>
            </div>

            {/* ── Query Inspector ─────────────────────────────────────────── */}
            <div className="analytics-query-section">
                <div className="query-inspector" id="query-inspector">
                    <div className="query-inspector-header">
                        <div className="query-inspector-title">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="16 18 22 12 16 6"/>
                                <polyline points="8 6 2 12 8 18"/>
                            </svg>
                            MongoDB Aggregation Pipeline — Query Inspector
                        </div>
                        <div className="query-tabs">
                            {Object.entries(QUERY_LABELS).map(([key, label]) => (
                                <button
                                    key={key}
                                    className={`query-tab${activeQuery === key ? ' active' : ''}`}
                                    onClick={() => setActiveQuery(key)}
                                    id={`query-tab-${key}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="query-body">
                        <div className="query-meta">
                            <span className="query-meta-item">
                                <span className="query-meta-dot" />
                                Collection:&nbsp;
                                <strong style={{ color: '#94a3b8' }}>
                                    {activeQuery === 'user-signups' || activeQuery === 'cart-analysis'
                                        ? 'shopease.users'
                                        : activeQuery === 'overview'
                                        ? 'shopease.orders'
                                        : 'shopease.orders'}
                                </strong>
                            </span>
                            <span className="query-meta-item">
                                Stages:&nbsp;
                                <strong style={{ color: '#94a3b8' }}>
                                    {pipelines[activeQuery]?.length ?? '—'}
                                </strong>
                            </span>
                            <span className="query-meta-item">
                                Engine: <strong style={{ color: '#94a3b8' }}>MongoDB Aggregation v6</strong>
                            </span>
                        </div>
                        <pre
                            className="query-code"
                            dangerouslySetInnerHTML={{
                                __html: pipelines[activeQuery]
                                    ? highlightPipeline(pipelines[activeQuery])
                                    : loading
                                    ? '// Loading pipeline...'
                                    : '// No pipeline available — seed data first',
                            }}
                        />
                    </div>
                </div>
            </div>

            {/* ── Cart Analysis Table ─────────────────────────────────────── */}
            <div className="analytics-cart-section">
                <div className="cart-table-card" id="cart-analysis-table">
                    <div className="cart-table-header">
                        <div>
                            <h3 className="cart-table-title">Live Cart Analysis</h3>
                            <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#475569' }}>
                                Real-time $objectToArray aggregation on shopease.users.cartData
                            </p>
                        </div>
                        <span
                            className="cart-table-badge"
                            style={{ cursor: 'pointer' }}
                            onClick={() => setActiveQuery('cart-analysis')}
                        >
                            View Pipeline ↑
                        </span>
                    </div>
                    <table className="cart-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Product</th>
                                <th>Category</th>
                                <th>Price</th>
                                <th className="ct-bar-cell">Qty in Carts</th>
                                <th>Users</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#334155' }}>
                                        Loading cart data…
                                    </td>
                                </tr>
                            ) : cartAnalysis?.data?.length ? (
                                cartAnalysis.data.map((item, idx) => (
                                    <tr key={item._id}>
                                        <td className="ct-rank">{String(idx + 1).padStart(2, '0')}</td>
                                        <td>
                                            <span className="ct-name" title={item.productName}>
                                                {item.productName}
                                            </span>
                                        </td>
                                        <td>
                                            <span className={`ct-category ${item.category}`}>
                                                {item.category}
                                            </span>
                                        </td>
                                        <td className="ct-price">${item.price?.toFixed(2)}</td>
                                        <td className="ct-bar-cell">
                                            <div className="ct-bar-wrap">
                                                <div className="ct-bar-bg">
                                                    <div
                                                        className="ct-bar-fill"
                                                        style={{
                                                            width: `${(item.totalQuantityInCarts / maxCartQty) * 100}%`,
                                                        }}
                                                    />
                                                </div>
                                                <span className="ct-qty">{item.totalQuantityInCarts}</span>
                                            </div>
                                        </td>
                                        <td className="ct-users">{item.usersWithItem}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#334155' }}>
                                        No items in any user's cart yet. Add products to cart first!
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Toast ──────────────────────────────────────────────────── */}
            {toast && (
                <div className={`analytics-toast ${toast.type}`} role="alert">
                    {toast.message}
                </div>
            )}
        </div>
    );
};

export default Analytics;
