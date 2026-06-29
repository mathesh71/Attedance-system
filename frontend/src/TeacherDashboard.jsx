import React, { useState, useEffect } from "react";
import "./Dashboard.css";
import {
  FaHome, FaChartBar, FaMapMarkedAlt, FaCog, FaMoon, FaSignOutAlt,
  FaBook, FaUserCheck, FaCheck, FaTimesCircle, FaMapPin, FaUsers, FaPlus,
  FaMapMarkerAlt, FaCalendarAlt, FaSun
} from "react-icons/fa";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement
} from "chart.js";
import { Bar, Pie } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

function TeacherDashboard() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [allAttendance, setAllAttendance] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [newSubject, setNewSubject] = useState({ name: "", code: "", start_time: "", end_time: "" });
  const [activeSetting, setActiveSetting] = useState("campus");
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");
  const [settings, setSettings] = useState({
    college_lat: 11.0168,
    college_lon: 76.9558,
    radius: 0.2,
    late_time: "09:05",
    absent_time: "10:00"
  });

  const userId = localStorage.getItem("userId") || "admin@campus.edu";
  const role = localStorage.getItem("role");
  const userName = localStorage.getItem("userName") || userId.split('@')[0];

  useEffect(() => {
    if (theme === "light") {
      document.body.classList.add("light-mode");
    } else {
      document.body.classList.remove("light-mode");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!userId || role !== "admin") {
      window.location.href = "/";
      return;
    }
    fetchSubjects();
    fetchStudents();
    fetchAllAttendance();
    fetchSettings();
  }, [userId, role]);

  const fetchSubjects = async () => {
    const res = await fetch("http://localhost:5000/subjects");
    if (res.ok) setSubjects(await res.json());
  };

  const fetchStudents = async () => {
    const res = await fetch("http://localhost:5000/students");
    if (res.ok) setStudents(await res.json());
  };

  const fetchAllAttendance = async () => {
    // We can fetch all by fetching get-attendance, wait, standard get-attendance route exists:
    const res = await fetch("http://localhost:5000/get-attendance");
    if (res.ok) {
      setAllAttendance(await res.json());
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch("http://localhost:5000/settings");
      if (res.ok) {
        setSettings(await res.json());
      }
    } catch (e) {
      console.log(e);
    }
  };

  const handleSaveCampusSettings = async () => {
    try {
      const res = await fetch("http://localhost:5000/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          college_lat: settings.college_lat,
          college_lon: settings.college_lon,
          radius: settings.radius
        })
      });
      if (res.ok) {
        alert("Campus settings saved successfully!");
      }
    } catch (e) {
      console.log(e);
    }
  };

  const handleSaveClassTimings = async () => {
    try {
      const res = await fetch("http://localhost:5000/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          late_time: settings.late_time,
          absent_time: settings.absent_time
        })
      });
      if (res.ok) {
        alert("Class timings saved successfully!");
      }
    } catch (e) {
      console.log(e);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  const handleAddSubject = async (e) => {
    e.preventDefault();
    if (!newSubject.name || !newSubject.code || !newSubject.start_time || !newSubject.end_time) {
      alert("Please fill in all subject details including class times.");
      return;
    }
    const res = await fetch("http://localhost:5000/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newSubject)
    });
    if (res.ok) {
      setNewSubject({ name: "", code: "", start_time: "", end_time: "" });
      fetchSubjects();
    }
  };

  const handleMarkAttendance = async (student_id, status) => {
    if (!selectedSubject) {
      alert("Please select a subject to mark attendance.");
      return;
    }
    const res = await fetch("http://localhost:5000/teacher/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id, subject_id: selectedSubject, status })
    });
    if (res.ok) {
      fetchAllAttendance();
    }
  };

  // CALCULATIONS FOR WIDGETS
  const today = new Date().toLocaleDateString();
  const todaysAttendance = allAttendance.filter(a => new Date(a.time).toLocaleDateString() === today);
  const presentToday = todaysAttendance.filter(a => a.status === 'Present').length;
  const insideCampusCount = todaysAttendance.filter(a => a.inside).length;
  const outsideCampusCount = todaysAttendance.filter(a => a.inside === false).length;

  const renderDashboard = () => (
    <>
      <div className="welcome-card">
        <div className="welcome-text">
          <h1>Welcome back, {userName}!</h1>
          <p>Here's an overview of campus attendance today</p>
        </div>
      </div>

      <div className="stats-row">
        <div className="stat-card blue">
          <FaUsers className="stat-icon" />
          <h2 className="stat-value">{students.length}</h2>
          <span className="stat-label">Total Registered Students</span>
        </div>
        <div className="stat-card">
          <div className="check-circle" style={{ width: '60px', height: '60px', fontSize: '1.5rem', marginBottom: '10px' }}>
            <FaCheck />
          </div>
          <h2 className="stat-value">{presentToday}</h2>
          <span className="stat-label">Total Present Today</span>
        </div>
        <div className="stat-card">
          <FaBook className="stat-icon" style={{ color: '#a855f7' }} />
          <h2 className="stat-value">{subjects.length}</h2>
          <span className="stat-label">Active Subjects</span>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div className="card-header">
          <h3>Manage Subjects</h3>
        </div>
        <div style={{ display: 'flex', gap: '2rem' }}>
          <form onSubmit={handleAddSubject} className="inline-form" style={{ flex: 1 }}>
            <input type="text" placeholder="Subject Name" value={newSubject.name} onChange={e => setNewSubject({ ...newSubject, name: e.target.value })} required />
            <input type="text" placeholder="Subject Code" value={newSubject.code} onChange={e => setNewSubject({ ...newSubject, code: e.target.value })} required />
            
            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Start Time</label>
                <input type="time" value={newSubject.start_time} onChange={e => setNewSubject({ ...newSubject, start_time: e.target.value })} required />
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>End Time</label>
                <input type="time" value={newSubject.end_time} onChange={e => setNewSubject({ ...newSubject, end_time: e.target.value })} required />
              </div>
            </div>
            
            <button type="submit" className="btn-primary" style={{ marginTop: '0.5rem' }}><FaPlus /> Add Subject</button>
          </form>
          <div style={{ flex: 1 }}>
            <h4 style={{ marginTop: 0 }}>Current Subjects</h4>
            <div className="settings-list">
              {subjects.map(s => (
                <div key={s._id} className="settings-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{s.name} ({s.code})</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      🕒 {s.start_time && s.end_time ? `${s.start_time} - ${s.end_time}` : 'No timings configured'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );

  const renderMarkAttendance = () => (
    <>
      <div className="page-header">
        <h1>Mark Attendance</h1>
        <p>Manually record or override student attendance</p>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Select Subject</h3>
        </div>
        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="subject-select"
          style={{ marginBottom: '1.5rem', width: '100%', maxWidth: '400px' }}
        >
          <option value="">-- Choose a subject --</option>
          {subjects.map(s => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
        </select>

        {selectedSubject ? (
          <div className="activity-list" style={{ marginTop: '1.5rem', border: '1px solid var(--card-border)', borderRadius: '12px' }}>
            {students.map(student => {
              const studentRecords = allAttendance
                .filter(a => a.student_id === student.email && a.subject_id === selectedSubject)
                .sort((a, b) => new Date(b.time) - new Date(a.time));
              const latestRecord = studentRecords.length > 0 ? studentRecords[0] : null;

              const statusClass = latestRecord ? latestRecord.status.toLowerCase() : '';

              return (
                <div key={student._id} className="activity-item" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div className="avatar" style={{ width: '40px', height: '40px', fontSize: '1rem' }}>
                      {student.email[0].toUpperCase()}
                    </div>
                    <div>
                      <h4 style={{ margin: '0 0 0.4rem 0', color: 'var(--text-main)', fontSize: '1.05rem' }}>{student.email}</h4>
                      {latestRecord ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span className={`status-badge ${statusClass}`} style={{ padding: '0.2rem 0.6rem', fontSize: '0.7rem' }}>
                            {latestRecord.status}
                          </span>
                          <span className="activity-time">{new Date(latestRecord.time).toLocaleString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}</span>
                        </div>
                      ) : (
                        <span className="activity-time">No recent record</span>
                      )}
                    </div>
                  </div>

                  <div className="mark-actions" style={{ display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => handleMarkAttendance(student.email, "Present")} className="mark-btn present">Present</button>
                    <button onClick={() => handleMarkAttendance(student.email, "Late")} className="mark-btn late">Late</button>
                    <button onClick={() => handleMarkAttendance(student.email, "Absent")} className="mark-btn absent">Absent</button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>Please select a subject to load students.</p>
        )}
      </div>
    </>
  );

  const renderLiveTracking = () => (
    <>
      <div className="page-header">
        <h1>Live Student Tracking</h1>
        <p>Real-time geofence monitoring across campus</p>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <FaMapPin className="stat-icon" style={{ color: '#10b981' }} />
          <h2 className="stat-value">{insideCampusCount}</h2>
          <span className="stat-label" style={{ color: '#10b981' }}>Inside Campus Today</span>
        </div>
        <div className="stat-card">
          <FaTimesCircle className="stat-icon" style={{ color: '#ef4444' }} />
          <h2 className="stat-value">{outsideCampusCount}</h2>
          <span className="stat-label" style={{ color: '#ef4444' }}>Outside Campus Today</span>
        </div>
        <div className="stat-card blue">
          <FaUsers className="stat-icon" />
          <h2 className="stat-value">{students.length}</h2>
          <span className="stat-label">Total Students</span>
        </div>
      </div>

      <div className="map-placeholder" style={{ padding: 0, overflow: 'hidden' }}>
        <iframe
          title="Campus Map"
          width="100%"
          height="100%"
          frameBorder="0"
          scrolling="no"
          marginHeight="0"
          marginWidth="0"
          src="https://www.openstreetmap.org/export/embed.html?bbox=76.9500,11.0100,76.9600,11.0200&layer=mapnik&marker=11.0168,76.9558"
          style={{ border: 0, width: '100%', height: '100%', minHeight: '400px' }}
        ></iframe>
      </div>
    </>
  );

  const renderReports = () => {
    let presentCount = 0; let absentCount = 0; let lateCount = 0;
    allAttendance.forEach(a => {
      if (a.status === 'Present') presentCount++;
      if (a.status === 'Absent') absentCount++;
      if (a.status === 'Late') lateCount++;
    });

    const pieData = {
      labels: ['Present', 'Absent', 'Late'],
      datasets: [{
        data: [presentCount, absentCount, lateCount],
        backgroundColor: ['#10b981', '#ef4444', '#f59e0b'],
        borderWidth: 0,
      }]
    };

    // Compute bar chart data from actual attendance records
    const dayCounts = { 1: { total: 0, present: 0 }, 2: { total: 0, present: 0 }, 3: { total: 0, present: 0 }, 4: { total: 0, present: 0 }, 5: { total: 0, present: 0 } };
    allAttendance.forEach(a => {
      const day = new Date(a.time).getDay();
      if (day >= 1 && day <= 5) {
        dayCounts[day].total++;
        if (a.status === 'Present' || a.status === 'Late') dayCounts[day].present++;
      }
    });

    const getRate = (day) => dayCounts[day].total === 0 ? 0 : Math.round((dayCounts[day].present / dayCounts[day].total) * 100);

    const barData = {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      datasets: [{
        label: 'Overall Activity %',
        data: [getRate(1), getRate(2), getRate(3), getRate(4), getRate(5)],
        backgroundColor: 'rgba(59, 130, 246, 0.5)',
      }]
    };

    return (
      <>
        <div className="page-header">
          <h1>Attendance Reports</h1>
          <p>Generate and visualize comprehensive attendance analytics</p>
        </div>
        <div className="charts-grid">
          <div className="chart-card">
            <h3>Campus Activity (Present Rate)</h3>
            <div style={{ position: 'relative', height: '250px', width: '100%' }}>
              <Bar data={barData} options={{ maintainAspectRatio: false }} />
            </div>
          </div>
          <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <h3>Global Attendance Breakdown</h3>
            <div style={{ width: '250px' }}><Pie data={pieData} /></div>
          </div>
        </div>
      </>
    );
  };

  const renderSettings = () => {
    return (
      <>
        <div className="page-header">
          <h1>System Settings</h1>
          <p>Configure geofencing, class timings, and notifications</p>
        </div>

        <div style={{ display: 'flex', gap: '2rem' }}>
          <div className="settings-list" style={{ flex: 1 }}>
            <div className={`settings-item ${activeSetting === 'campus' ? 'active' : ''}`} onClick={() => setActiveSetting('campus')}>
              <div className="settings-item-left"><FaMapMarkerAlt /> Campus Settings</div>
              {activeSetting === 'campus' && <FaCheck />}
            </div>
            <div className={`settings-item ${activeSetting === 'class' ? 'active' : ''}`} onClick={() => setActiveSetting('class')}>
              <div className="settings-item-left"><FaCalendarAlt /> Class Timings</div>
              {activeSetting === 'class' && <FaCheck />}
            </div>
            <div className={`settings-item ${activeSetting === 'notif' ? 'active' : ''}`} onClick={() => setActiveSetting('notif')}>
              <div className="settings-item-left"><FaCog /> Notifications</div>
              {activeSetting === 'notif' && <FaCheck />}
            </div>
          </div>

          <div className="card" style={{ flex: 2 }}>
            {activeSetting === 'campus' && (
              <div>
                <h3>Campus Geofence Settings</h3>
                <p style={{ color: 'var(--text-muted)' }}>Manage the geographic coordinates for the allowed check-in zone.</p>
                <div className="inline-form">
                  <label>Latitude</label>
                  <input 
                    type="text" 
                    value={settings.college_lat} 
                    onChange={e => setSettings({ ...settings, college_lat: e.target.value })} 
                  />
                  <label>Longitude</label>
                  <input 
                    type="text" 
                    value={settings.college_lon} 
                    onChange={e => setSettings({ ...settings, college_lon: e.target.value })} 
                  />
                  <label>Radius (km)</label>
                  <input 
                    type="text" 
                    value={settings.radius} 
                    onChange={e => setSettings({ ...settings, radius: e.target.value })} 
                  />
                  <button className="btn-primary" onClick={handleSaveCampusSettings}>Save Settings</button>
                </div>
              </div>
            )}
            {activeSetting === 'class' && (
              <div>
                <h3>Class Timings</h3>
                <p style={{ color: 'var(--text-muted)' }}>Manage check-in cutoffs.</p>
                <div className="inline-form">
                  <label>Late Mark Time</label>
                  <input 
                    type="time" 
                    value={settings.late_time} 
                    onChange={e => setSettings({ ...settings, late_time: e.target.value })} 
                  />
                  <label>Absent Mark Time</label>
                  <input 
                    type="time" 
                    value={settings.absent_time} 
                    onChange={e => setSettings({ ...settings, absent_time: e.target.value })} 
                  />
                  <button className="btn-primary" onClick={handleSaveClassTimings}>Save Timings</button>
                </div>
              </div>
            )}
            {activeSetting === 'notif' && (
              <div>
                <h3>Notifications</h3>
                <p style={{ color: 'var(--text-muted)' }}>Enable or disable administrator email alerts.</p>
                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input type="checkbox" defaultChecked /> Email daily attendance summary reports
                </label>
              </div>
            )}
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="user-profile">
          <div className="avatar" style={{ backgroundColor: '#ec4899' }}>{(userName || 'A')[0].toUpperCase()}</div>
          <div className="user-info">
            <span className="user-name">{userName}</span>
            <span className="user-role">Administrator</span>
            <span className="user-id">{userId}</span>
          </div>
        </div>

        <div className="nav-links">
          <div className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
            <FaHome /> Dashboard
          </div>
          <div className={`nav-item ${activeTab === 'mark' ? 'active' : ''}`} onClick={() => setActiveTab('mark')}>
            <FaUserCheck /> Mark Attendance
          </div>
          <div className={`nav-item ${activeTab === 'live' ? 'active' : ''}`} onClick={() => setActiveTab('live')}>
            <FaMapMarkedAlt /> Live Tracking
          </div>
          <div className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`} onClick={() => setActiveTab('reports')}>
            <FaChartBar /> Reports
          </div>
          <div className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
            <FaCog /> Settings
          </div>
        </div>

        <div className="sidebar-bottom">
          <button className="dark-mode-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <FaSun /> : <FaMoon />} {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button className="logout-btn" onClick={handleLogout}><FaSignOutAlt /> Logout</button>
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {activeTab === 'dashboard' && renderDashboard()}
        {activeTab === 'mark' && renderMarkAttendance()}
        {activeTab === 'live' && renderLiveTracking()}
        {activeTab === 'reports' && renderReports()}
        {activeTab === 'settings' && renderSettings()}
      </div>
    </div>
  );
}

export default TeacherDashboard;
