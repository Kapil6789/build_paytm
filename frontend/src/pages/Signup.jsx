import { useState } from "react";
import axios from "axios";
import { API_URL } from "../api";
import { Link, useNavigate } from "react-router-dom";
import { AuthLayout, AuthField, Brand } from "../components/AuthLayout";

export const Signup = () => {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [balance, setBalance] = useState("0");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await axios.post(`${API_URL}/user/signup`, {
        username: username.trim(), firstName: firstName.trim(), lastName: lastName.trim(),
        phoneNumber: phoneNumber.trim(), password, balance,
      });
      if (!response.data.token) throw new Error("The server did not return a sign-up token.");
      localStorage.setItem("token", response.data.token);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || (err.response?.status === 409
        ? "That account already exists. Try signing in instead."
        : "We couldn’t create your account. Check your details and make sure the server is running."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout mode="create" title="A simpler way to pay" description="Create your wallet and keep everyday payments moving.">
      <div className="auth-mobile-brand"><Brand /></div>
      <div className="auth-heading">
        <span className="auth-kicker">GET STARTED IN A MINUTE</span>
        <h1>Create your account</h1>
        <p>Tell us a little about yourself to get started.</p>
      </div>
      <form className="auth-form signup-form" onSubmit={handleSubmit}>
        <div className="auth-field-row">
          <AuthField id="signup-first-name" label="First name" type="text" placeholder="Akhil"
            autoComplete="given-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} required />
          <AuthField id="signup-last-name" label="Last name" type="text" placeholder="Jay"
            autoComplete="family-name" value={lastName} onChange={(event) => setLastName(event.target.value)} required />
        </div>
        <AuthField id="signup-username" label="Username" type="text" placeholder="you@example.com"
          autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
        <AuthField id="signup-phone" label="Phone number (optional)" type="tel" placeholder="+919876543210"
          autoComplete="tel" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} />
        <p className="auth-hint">Include the country code to let people find you by phone.</p>
        <AuthField id="signup-password" label="Password" type="password" placeholder="Choose a password"
          autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <AuthField id="signup-balance" label="Opening balance" type="number" min="0" step="1" placeholder="0"
          value={balance} onChange={(event) => setBalance(event.target.value)} required />
        <p className="auth-hint">You can change your wallet balance later.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}<span aria-hidden="true">→</span>
        </button>
      </form>
      <p className="auth-switch">Already have an account? <Link to="/signin">Sign in</Link></p>
      <p className="auth-secure"><span aria-hidden="true">✦</span> Your account details stay private and secure.</p>
    </AuthLayout>
  );
};
