import React, { useState } from "react";
import "./Signup.css";
import { FaUser } from "react-icons/fa";
import { Link } from "react-router-dom";

function Signup() {
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    role: "student"
  });

  const [message, setMessage] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "role") {
      setForm({ username: "", email: "", password: "", role: value });
      setMessage(null);
    } else {
      setForm({ ...form, [name]: value });
      setMessage(null);
    }
  };

  const handleSignup = async () => {
    const res = await fetch("http://localhost:5000/auth", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...form,
        action: "signup"   // ✅ FIXED
      }),
    });

    const data = await res.json();

    if (res.ok) {
      setMessage({ text: "Signup successful! Please login.", type: "success" });

      setTimeout(() => {
        window.location.href = "/";
      }, 1500);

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
        <p className="subtitle">Create your account</p>

        {/* 🔥 MESSAGE */}
        {message && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        {/* USERNAME */}
        <div className="input-group">
          <label>Full Name / Username</label>
          <input
            type="text"
            name="username"
            value={form.username}
            onChange={handleChange}
            placeholder="John Doe"
          />
        </div>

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

        <button onClick={handleSignup} className="login-btn">
          Sign up →
        </button>

        <p className="signup-text">
          Already have an account? <Link to="/">Login</Link>
        </p>

      </div>
    </div>
  );
}

export default Signup;