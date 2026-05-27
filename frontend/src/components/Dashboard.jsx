import { useState, useEffect } from 'react'
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'

const INGESTION_URL = 'http://localhost:5001'

function StatCard({ label, value, unit }) {
  return (
    <div style={{
      backgroundColor: '#1e1e1e',
      borderRadius: '10px',
      padding: '20px',
      flex: 1,
      minWidth: '140px',
    }}>
      <p style={{ margin: 0, color: '#888', fontSize: '13px' }}>{label}</p>
      <h2 style={{ margin: '8px 0 0', color: '#fff', fontSize: '28px' }}>
        {value}<span style={{ fontSize: '14px', color: '#888', marginLeft: '4px' }}>{unit}</span>
      </h2>
    </div>
  )
}

function Dashboard() {
  const [overview, setOverview] = useState(null)
  const [latencyData, setLatencyData] = useState([])
  const [requestData, setRequestData] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [ov, lat, req] = await Promise.all([
          fetch(`${INGESTION_URL}/stats/overview`).then(r => r.json()),
          fetch(`${INGESTION_URL}/stats/latency`).then(r => r.json()),
          fetch(`${INGESTION_URL}/stats/requests`).then(r => r.json()),
        ])
        setOverview(ov)
        setLatencyData(lat)
        setRequestData(req)
      } catch (err) {
        console.error('Failed to fetch stats:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchAll()
  }, [])

  if (loading) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#121212', color: '#888' }}>
      Loading dashboard...
    </div>
  )

  return (
    <div style={{ flex: 1, overflowY: 'auto', backgroundColor: '#121212', padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <h2 style={{ margin: 0, color: '#fff', fontSize: '20px' }}>Dashboard</h2>

      {/* Overview cards */}
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <StatCard label="Total Requests" value={overview?.totalRequests ?? 0} />
        <StatCard label="Avg Latency" value={overview?.avgLatencyMs ?? 0} unit="ms" />
        <StatCard label="Error Rate" value={overview?.errorRate ?? 0} unit="%" />
        <StatCard label="Total Tokens" value={overview?.totalTokens ?? 0} />
      </div>

      {/* Latency chart */}
      <div style={{ backgroundColor: '#1e1e1e', borderRadius: '10px', padding: '20px' }}>
        <p style={{ margin: '0 0 16px', color: '#888', fontSize: '13px' }}>Avg Latency (last 24h)</p>
        {latencyData.length === 0
          ? <p style={{ color: '#555', textAlign: 'center' }}>No data yet</p>
          : <ResponsiveContainer width="100%" height={220}>
              <LineChart data={latencyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis dataKey="time" stroke="#555" tick={{ fill: '#888', fontSize: 12 }} />
                <YAxis stroke="#555" tick={{ fill: '#888', fontSize: 12 }} unit="ms" />
                <Tooltip contentStyle={{ backgroundColor: '#2a2a2a', border: 'none', color: '#fff' }} />
                <Line type="monotone" dataKey="avgLatency" stroke="#0070f3" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
        }
      </div>

      {/* Requests chart */}
      <div style={{ backgroundColor: '#1e1e1e', borderRadius: '10px', padding: '20px' }}>
        <p style={{ margin: '0 0 16px', color: '#888', fontSize: '13px' }}>Requests & Errors (last 24h)</p>
        {requestData.length === 0
          ? <p style={{ color: '#555', textAlign: 'center' }}>No data yet</p>
          : <ResponsiveContainer width="100%" height={220}>
              <BarChart data={requestData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis dataKey="time" stroke="#555" tick={{ fill: '#888', fontSize: 12 }} />
                <YAxis stroke="#555" tick={{ fill: '#888', fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: '#2a2a2a', border: 'none', color: '#fff' }} />
                <Legend wrapperStyle={{ color: '#888' }} />
                <Bar dataKey="requests" fill="#0070f3" radius={[4, 4, 0, 0]} />
                <Bar dataKey="errors" fill="#ff4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
        }
      </div>
    </div>
  )
}

export default Dashboard
