import React, { useState, useEffect } from "react";
import "./Dashboard.css";
import { 
  FaHome, FaChartBar, FaMapMarkedAlt, FaCog, FaMoon, FaSignOutAlt, 
  FaMapMarkerAlt, FaCheck, FaCheckCircle, FaCalendarAlt, FaDownload,
  FaMapPin, FaTimesCircle, FaUsers, FaClock, FaSun
} from "react-icons/fa";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement
} from "chart.js";
import { Bar, Pie } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

function StudentDashboard() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [attendance, setAttendance] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [isInside, setIsInside] = useState(false);
  const [activeSetting, setActiveSetting] = useState('notif');
  const [allStudents, setAllStudents] = useState([]);
  const [allAttendance, setAllAttendance] = useState([]);
  const [theme, setTheme] = useState(localStorage.getItem("theme") || "dark");
  const userId = localStorage.getItem("userId") || "student@campus.edu";
  const userName = localStorage.getItem("userName") || userId.split('@')[0];

  const [campusSettings, setCampusSettings] = useState(null);
  const [locationError, setLocationError] = useState(false);
  const [locationErrorMsg, setLocationErrorMsg] = useState("");
  const [dismissedLocationWarning, setDismissedLocationWarning] = useState(false);
  const [currentCoords, setCurrentCoords] = useState(null);
  const [isMarking, setIsMarking] = useState(false);

  useEffect(() => {
    if (theme === "light") {
      document.body.classList.add("light-mode");
    } else {
      document.body.classList.remove("light-mode");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    fetchSubjects();
    fetchAttendance();
    fetchAllStudents();
    fetchAllAttendance();
    fetchCampusSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const fetchSubjects = async () => {
    try {
      const res = await fetch("http://localhost:5000/subjects");
      if(res.ok) {
        const data = await res.json();
        setSubjects(data);
      }
    } catch(e) { console.log(e); }
  };

  const fetchAttendance = async () => {
    try {
      const res = await fetch(`http://localhost:5000/attendance/student/${userId}`);
      if(res.ok) {
        const data = await res.json();
        setAttendance(data);
      }
    } catch(e) { console.log(e); }
  };

  const fetchAllStudents = async () => {
    try {
      const res = await fetch("http://localhost:5000/students");
      if(res.ok) {
        setAllStudents(await res.json());
      }
    } catch(e) { console.log(e); }
  };

  const fetchAllAttendance = async () => {
    try {
      const res = await fetch("http://localhost:5000/get-attendance");
      if(res.ok) {
        setAllAttendance(await res.json());
      }
    } catch(e) { console.log(e); }
  };

  const fetchCampusSettings = async () => {
    try {
      const res = await fetch("http://localhost:5000/settings");
      if (res.ok) {
        const data = await res.json();
        setCampusSettings(data);
      }
    } catch (e) {
      console.log("Error fetching settings:", e);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const checkAndMarkAttendance = async (latitude, longitude) => {
    if (!campusSettings || subjects.length === 0 || isMarking) return;

    // Calculate distance
    const dist = calculateDistance(latitude, longitude, campusSettings.college_lat, campusSettings.college_lon);
    const inside = dist <= campusSettings.radius;
    setIsInside(inside);

    // Let's find today's pending classes
    const todayDateStr = new Date().toLocaleDateString();
    const todaysAtt = attendance.filter(a => new Date(a.time).toLocaleDateString() === todayDateStr);
    const attendedSubjIds = todaysAtt.map(a => a.subject_id);

    // Filter subjects that haven't been marked today
    const unmarkedSubjects = subjects.filter(s => !attendedSubjIds.includes(s._id));

    // Get current time
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const currentTimeInMinutes = hours * 60 + minutes;

    for (const sub of unmarkedSubjects) {
      let startTimeInMinutes, endTimeInMinutes;

      if (sub.start_time && sub.end_time) {
        const [startH, startM] = sub.start_time.split(":").map(Number);
        const [endH, endM] = sub.end_time.split(":").map(Number);
        startTimeInMinutes = startH * 60 + startM;
        endTimeInMinutes = endH * 60 + endM;
      } else {
        // Fallback to global settings
        const [lateH, lateM] = campusSettings.late_time.split(":").map(Number);
        const [absentH, absentM] = campusSettings.absent_time.split(":").map(Number);
        startTimeInMinutes = lateH * 60 + lateM - 5;
        endTimeInMinutes = absentH * 60 + absentM;
      }

      let shouldMark = false;

      if (currentTimeInMinutes > endTimeInMinutes) {
        // Class ended and unmarked today -> Mark Absent
        shouldMark = true;
      } else if (currentTimeInMinutes >= startTimeInMinutes && currentTimeInMinutes <= endTimeInMinutes) {
        // Class is currently active
        if (inside) {
          // Inside college during class hours -> Mark Present/Late
          shouldMark = true;
        }
      }

      if (shouldMark) {
        setIsMarking(true);
        try {
          const res = await fetch("http://localhost:5000/location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              student_id: userId,
              subject_id: sub._id,
              lat: latitude,
              lon: longitude
            })
          });
          const data = await res.json();
          if (res.ok) {
            fetchAttendance(); // Refresh attendance list
            break; // Stop and wait for the next interval to prevent duplicate updates
          } else {
            console.log("Attendance API error:", data.message);
          }
        } catch (err) {
          console.log("Error marking attendance:", err);
        } finally {
          setIsMarking(false);
        }
      }
    }
  };

  // 1. Geolocation Watcher
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocationErrorMsg("Geolocation is not supported by your browser");
      setLocationError(true);
      return;
    }

    const handleSuccess = (position) => {
      const { latitude, longitude } = position.coords;
      setCurrentCoords({ latitude, longitude });
      setLocationError(false);
    };

    const handleError = (error) => {
      console.log("Geolocation error:", error);
      let msg = "Please enable location services to mark your attendance automatically.";
      if (error.code === error.PERMISSION_DENIED) {
        msg = "Location permission was denied. Please allow location access in your browser settings to mark attendance automatically.";
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        msg = "Location information is unavailable. Please make sure your device's GPS/location is turned ON.";
      } else if (error.code === error.TIMEOUT) {
        msg = "Location request timed out. Retrying...";
      }
      setLocationErrorMsg(msg);
      setLocationError(true);
    };

    const watchId = navigator.geolocation.watchPosition(
      handleSuccess,
      handleError,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  useEffect(() => {
    if (!currentCoords || !campusSettings || subjects.length === 0) return;

    // Run check immediately
    checkAndMarkAttendance(currentCoords.latitude, currentCoords.longitude);

    // Run check every 20 seconds
    const interval = setInterval(() => {
      checkAndMarkAttendance(currentCoords.latitude, currentCoords.longitude);
    }, 20000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCoords, campusSettings, subjects, attendance]);

  // Calculate dynamic stats
  const todayDate = new Date().toLocaleDateString();
  const todaysRecords = attendance.filter(a => new Date(a.time).toLocaleDateString() === todayDate);
  const latestRecord = todaysRecords.length > 0 ? todaysRecords[todaysRecords.length - 1] : null;
  const todaysStatus = latestRecord ? latestRecord.status : "Pending";
  
  const attendedSubjectIds = todaysRecords.map(a => a.subject_id);
  const nextSubject = subjects.find(s => !attendedSubjectIds.includes(s._id));
  
  let presentCount = 0, lateCount = 0, absentCount = 0;
  attendance.forEach(a => {
    if(a.status === 'Present') presentCount++;
    else if(a.status === 'Late') lateCount++;
    else if(a.status === 'Absent') absentCount++;
  });
  
  const totalRecords = presentCount + lateCount + absentCount;
  const overallPercentage = totalRecords === 0 ? 0 : Math.round(((presentCount + lateCount) / totalRecords) * 100);

  // Render Dashboard Tab
  const renderDashboard = () => (
    <>
      <div className="welcome-card">
        <div className="welcome-text">
          <h1>Welcome back, {userName}!</h1>
          <p>Here's what's happening with your attendance today</p>
        </div>
        <div className="welcome-actions">
          <div className={`status-pill ${isInside ? 'inside' : 'outside'}`}>
            <div className={`status-dot ${isInside ? 'green' : 'red'}`}></div>
            {isInside ? 'Inside Campus' : 'Outside Campus'}
          </div>
          <div className="auto-status-badge">
            <FaCheckCircle className="pulse-green-icon" /> Auto-Marking Active
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="card status-large-card">
          <div className="card-header">
            <FaCalendarAlt style={{color: '#3b82f6', marginTop: '4px'}} />
            <div>
              <h3>Today's Status</h3>
              <p>{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>
            </div>
          </div>
          
          <div className="status-display">
            {todaysStatus === 'Present' || todaysStatus === 'Late' ? (
               <div className="check-circle"><FaCheck /></div>
            ) : todaysStatus === 'Absent' ? (
               <div className="check-circle" style={{borderColor: '#ef4444', color: '#ef4444'}}><FaTimesCircle /></div>
            ) : (
               <div className="check-circle" style={{borderColor: '#f59e0b', color: '#f59e0b'}}>?</div>
            )}
            
            <h2 style={{
              color: todaysStatus === 'Absent' ? '#ef4444' : todaysStatus === 'Pending' ? '#f59e0b' : 'var(--accent-green)'
            }}>
              {todaysStatus}
            </h2>
            <p>Entry: {latestRecord ? new Date(latestRecord.time).toLocaleTimeString() : '--'} | Exit: Pending</p>
            
            <div className="progress-bar-container">
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{width: `${overallPercentage}%`}}></div>
              </div>
              <span className="progress-text">{overallPercentage}% overall attendance</span>
            </div>
          </div>
        </div>

        <div className="right-column">
          <div className="card mini-card">
            <div className="mini-card-icon"><FaCheckCircle /></div>
            <div>
              <p style={{margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)'}}>Overall</p>
              <h2 style={{margin: 0, fontSize: '1.8rem'}}>{overallPercentage}%</h2>
            </div>
          </div>

          <div className="card gradient-card">
            <h4>Next Class</h4>
            <h2>{nextSubject ? nextSubject.code : 'No Classes'}</h2>
            <p>{nextSubject ? nextSubject.name : 'All classes completed'}</p>
          </div>
        </div>
      </div>
      
      <div className="card recent-activity-card">
        <div className="card-header">
          <h3>Recent Activity</h3>
        </div>
        <div className="activity-list">
          {attendance.length > 0 ? (
            [...attendance].sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).map(record => {
              const subj = subjects.find(s => s._id === record.subject_id);
              const statusClass = record.status ? record.status.toLowerCase() : 'pending';
              const dateObj = record.time ? new Date(record.time) : new Date();
              
              return (
                <div key={record._id} className="activity-item">
                  <div className={`activity-icon ${statusClass}`}>
                    {record.status === 'Present' && <FaCheck />}
                    {record.status === 'Late' && <FaClock />}
                    {record.status === 'Absent' && <FaTimesCircle />}
                  </div>
                  <div className="activity-details">
                    <h4>{subj ? subj.name : 'Unknown Subject'}</h4>
                    <span className="activity-time">
                      {dateObj.toLocaleDateString()} at {dateObj.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </span>
                  </div>
                  <div className="activity-status">
                    <span className={`status-badge ${statusClass}`}>
                      {record.status || 'Pending'}
                    </span>
                  </div>
                </div>
              );
            })
          ) : (
             <div className="no-activity">No attendance records found.</div>
          )}
        </div>
      </div>
    </>
  );

  // Render Reports Tab
  const renderReports = () => {
    // Compute bar chart data from actual attendance records
    // Index: 0=Sun, 1=Mon, ..., 6=Sat (we will extract Mon-Fri, so index 1-5)
    const dayCounts = { 1: { total: 0, present: 0 }, 2: { total: 0, present: 0 }, 3: { total: 0, present: 0 }, 4: { total: 0, present: 0 }, 5: { total: 0, present: 0 } };
    attendance.forEach(a => {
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
        label: 'Attendance %',
        data: [getRate(1), getRate(2), getRate(3), getRate(4), getRate(5)],
        backgroundColor: 'rgba(59, 130, 246, 0.5)',
      }]
    };
    const pieData = {
      labels: ['Present', 'Absent', 'Late'],
      datasets: [{
        data: [presentCount, absentCount, lateCount],
        backgroundColor: ['#10b981', '#ef4444', '#f59e0b'],
        borderWidth: 0,
      }]
    };

    return (
      <>
        <div className="page-header">
          <h1>Attendance Reports</h1>
          <p>Generate and visualize comprehensive attendance analytics</p>
        </div>

        <div className="filter-row">
          <div style={{display: 'flex', gap: '1rem', alignItems: 'center'}}>
            <FaCalendarAlt style={{color: '#3b82f6', fontSize: '1.5rem'}} />
            <div className="filter-group">
              <label>Report Type</label>
              <select><option>Daily</option><option>Weekly</option></select>
            </div>
            <div className="filter-group">
              <label>Date Range</label>
              <select><option>Week</option><option>Month</option></select>
            </div>
          </div>
          <div style={{display: 'flex', gap: '1rem', marginLeft: 'auto'}}>
            <button className="btn-primary"><FaDownload /> Download CSV</button>
            <button className="btn-pink"><FaDownload /> Download PDF</button>
          </div>
        </div>

        <div className="charts-grid">
          <div className="chart-card">
            <h3>Week Attendance Rate</h3>
            <div style={{ position: 'relative', height: '250px', width: '100%' }}>
              <Bar data={barData} options={{ maintainAspectRatio: false }} />
            </div>
          </div>
          <div className="chart-card" style={{display:'flex', flexDirection:'column', alignItems:'center'}}>
            <h3>Monthly Attendance Breakdown</h3>
            <div style={{width: '250px'}}><Pie data={pieData} /></div>
          </div>
        </div>
      </>
    );
  };

  // Render Live Tracking Tab
  const renderLiveTracking = () => {
    const todayStr = new Date().toLocaleDateString();
    const todaysAllAttendance = allAttendance.filter(a => new Date(a.time).toLocaleDateString() === todayStr);
    const insideCount = todaysAllAttendance.filter(a => a.inside).length;
    const outsideCount = todaysAllAttendance.filter(a => a.inside === false).length;

    return (
      <>
        <div className="page-header">
          <h1>Live Student Tracking</h1>
          <p>Real-time geofence monitoring across campus</p>
        </div>

        <div className="stats-row">
          <div className="stat-card">
            <FaMapPin className="stat-icon" style={{color: '#10b981'}} />
            <h2 className="stat-value">{insideCount}</h2>
            <span className="stat-label" style={{color: '#10b981'}}>Inside Campus Today</span>
          </div>
          <div className="stat-card">
            <FaTimesCircle className="stat-icon" style={{color: '#ef4444'}} />
            <h2 className="stat-value">{outsideCount}</h2>
            <span className="stat-label" style={{color: '#ef4444'}}>Outside Campus Today</span>
          </div>
          <div className="stat-card blue">
            <FaUsers className="stat-icon" />
            <h2 className="stat-value">{allStudents.length}</h2>
            <span className="stat-label">Total Students</span>
          </div>
        </div>

        <div className="map-placeholder" style={{padding: 0, overflow: 'hidden'}}>
          <iframe 
            title="Campus Map"
            width="100%" 
            height="100%" 
            frameBorder="0" 
            scrolling="no" 
            marginHeight="0" 
            marginWidth="0" 
            src="https://www.openstreetmap.org/export/embed.html?bbox=76.9500,11.0100,76.9600,11.0200&layer=mapnik&marker=11.0168,76.9558"
            style={{border: 0, width: '100%', height: '100%', minHeight: '400px'}}
          ></iframe>
        </div>
      </>
    );
  };

  // Render Settings Tab
  const renderSettings = () => {
    return (
      <>
        <div className="page-header">
          <h1>System Settings</h1>
          <p>Configure notification preferences</p>
        </div>

        <div style={{display: 'flex', gap: '2rem'}}>
          <div className="settings-list" style={{flex: 1}}>
            <div className={`settings-item ${activeSetting === 'notif' ? 'active' : ''}`} onClick={() => setActiveSetting('notif')}>
              <div className="settings-item-left"><FaCog /> Notifications</div>
              {activeSetting === 'notif' && <FaCheck />}
            </div>
          </div>
          
          <div className="card" style={{flex: 2}}>
            {activeSetting === 'notif' && (
              <div>
                <h3>Notifications</h3>
                <p style={{color: 'var(--text-muted)'}}>Enable or disable email alerts.</p>
                <label style={{display: 'flex', gap: '0.5rem', alignItems: 'center'}}>
                  <input type="checkbox" defaultChecked /> Email me on marked Absent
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
      {locationError && !dismissedLocationWarning && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-icon-container">
              <FaMapMarkerAlt />
            </div>
            <h3>Location Services Required</h3>
            <p>{locationErrorMsg}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <button className="modal-btn" onClick={() => {
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    const { latitude, longitude } = pos.coords;
                    setCurrentCoords({ latitude, longitude });
                    setLocationError(false);
                  },
                  (err) => {
                    console.log("Retry failed", err);
                  }
                );
              }}>
                Try Again / I've turned it ON
              </button>
              <button 
                className="modal-btn" 
                style={{ backgroundColor: 'transparent', border: '1px solid var(--card-border)', color: 'var(--text-muted)' }} 
                onClick={() => setDismissedLocationWarning(true)}
              >
                Dismiss / View Dashboard anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div className="sidebar">
        <div className="user-profile">
          <div className="avatar">{(userName || 'S')[0].toUpperCase()}</div>
          <div className="user-info">
            <span className="user-name">{userName}</span>
            <span className="user-role">Student</span>
            <span className="user-id">{userId}</span>
          </div>
        </div>

        <div className="nav-links">
          <div className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
            <FaHome /> Dashboard
          </div>
          <div className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`} onClick={() => setActiveTab('reports')}>
            <FaChartBar /> Reports
          </div>
          <div className={`nav-item ${activeTab === 'live' ? 'active' : ''}`} onClick={() => setActiveTab('live')}>
            <FaMapMarkedAlt /> Live Tracking
          </div>
          <div className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
            <FaCog /> Settings
          </div>
        </div>

        <div className="sidebar-bottom">
          <button className="dark-mode-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <FaSun /> : <FaMoon />} {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button className="logout-btn" onClick={handleLogout}>
            <FaSignOutAlt /> Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {locationError && dismissedLocationWarning && (
          <div className="location-warning-banner" onClick={() => setDismissedLocationWarning(false)}>
            <FaMapMarkerAlt className="banner-icon" />
            <span>Location services are disabled. Auto-attendance is inactive. Click to resolve.</span>
          </div>
        )}

        {activeTab === 'dashboard' && renderDashboard()}
        {activeTab === 'reports' && renderReports()}
        {activeTab === 'live' && renderLiveTracking()}
        {activeTab === 'settings' && renderSettings()}
      </div>
    </div>
  );
}

export default StudentDashboard;
