import React, { useState } from "react";
import "./Login.css";
import { FaUser } from "react-icons/fa";
import { Link } from "react-router-dom";

function Login() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    role: "student"
  });

  const [message, setMessage] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "role") {
      setForm({ email: "", password: "", role: value });
      setMessage(null);
    } else {
      setForm({ ...form, [name]: value });
      setMessage(null);
    }
  };

  const handleLogin = async () => {
    const res = await fetch("http://localhost:5000/auth", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...form,
        action: "login"   // ✅ CORRECT
      })
    });

    const data = await res.json();

    if (res.ok) {
      setMessage({ text: "Login successful", type: "success" });
      localStorage.setItem("role", data.role);
      localStorage.setItem("userId", data.userId);
      if (data.username) localStorage.setItem("userName", data.username);

      setTimeout(() => {
        if (data.role === "admin") {
          window.location.href = "/admin";
        } else {
          window.location.href = "/student";
        }
      }, 1000);

    } else {
      setMessage({ text: data.message, type: "error" });
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">

        <div className="logo">
          <FaUser />
        </div>

        <h2>Smart Campus</h2>
        <p className="subtitle">Sign in to your account</p>

        {/* 🔥 MESSAGE */}
        {message && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        {/* EMAIL */}
        <div className="input-group">
          <label>Email / Student ID</label>
          <input
            type="text"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="student@campus.edu"
          />
        </div>

        {/* PASSWORD */}
        <div className="input-group">
          <label>Password</label>
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder="password123"
          />
        </div>

        {/* ROLE */}
        <div className="role-group">
          <label>Role</label>
          <div className="role-options">
            <label className="radio">
              <input
                type="radio"
                name="role"
                value="student"
                checked={form.role === "student"}
                onChange={handleChange}
              />
              Student
            </label>

            <label className="radio">
              <input
                type="radio"
                name="role"
                value="admin"
                checked={form.role === "admin"}
                onChange={handleChange}
              />
              Admin/Faculty
            </label>
          </div>
        </div>

        <button onClick={handleLogin} className="login-btn">
          Sign in →
        </button>

        <p className="signup-text">
          Don't have an account? <Link to="/signup">Sign up</Link>
        </p>

      </div>
    </div>
  );
}

export default Login;