import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { API_URL } from "../api";
import { Link, useNavigate } from "react-router-dom";

const api = API_URL;
const formatRupees = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0,
}).format(amount ?? 0);
const formatTransactionDate = (date) => new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short",
}).format(new Date(date));

export const Dashboard = () => {
  const [account, setAccount] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [transactionSummary, setTransactionSummary] = useState({
    totalSent: 0, sentCount: 0, totalReceived: 0, receivedCount: 0, transactionCount: 0,
  });
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [transactionsError, setTransactionsError] = useState("");
  const [recipients, setRecipients] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [error, setError] = useState("");
  const [usersError, setUsersError] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const accountMenuRef = useRef(null);

  useEffect(() => {
    if (!accountMenuOpen) return;

    function closeOnOutsideClick(event) {
      if (!accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
        accountMenuRef.current?.querySelector("button")?.focus();
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    if (!token) {
      navigate("/signin", { replace: true });
      return;
    }
    axios.get(`${api}/user/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => setAccount(data.user))
      .catch((err) => {
        if (err.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/signin", { replace: true });
        } else setError("We couldn’t load your wallet. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [navigate, token]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    axios.get(`${api}/account/transactions`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(({ data }) => {
      if (!Array.isArray(data.transactions) || !data.summary) {
        throw new Error("Invalid transaction history response.");
      }
      setTransactions(data.transactions);
      setTransactionSummary(data.summary);
    }).catch((err) => {
      if (err.name === "CanceledError") return;
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        navigate("/signin", { replace: true });
      } else setTransactionsError("We couldn’t load your transactions. Please try again.");
    }).finally(() => {
      if (!controller.signal.aborted) setTransactionsLoading(false);
    });
    return () => controller.abort();
  }, [navigate, token]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setUsersLoading(true);
      setUsersError("");
      axios.get(`${api}/user/search`, {
        params: { query },
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      }).then(({ data }) => setRecipients(data.users ?? []))
        .catch((err) => {
          if (err.name !== "CanceledError") setUsersError("We couldn’t load recipients. Try again in a moment.");
        })
        .finally(() => { if (!controller.signal.aborted) setUsersLoading(false); });
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, token]);

  const initials = `${account?.firstName?.[0] ?? "U"}${account?.lastName?.[0] ?? ""}`.toUpperCase();
  const fullName = [account?.firstName, account?.lastName].filter(Boolean).join(" ") || "Your account";

  function openTransfer(recipient) {
    const name = `${recipient.firstName} ${recipient.lastName}`.trim();
    navigate(`/sendmoney?id=${recipient.id}&name=${encodeURIComponent(name)}&username=${encodeURIComponent(recipient.username)}`);
  }

  function signOut() {
    localStorage.removeItem("token");
    navigate("/signin", { replace: true });
  }

  return (
    <div className="wallet-app">
      <header className="app-nav">
        <Link to="/dashboard" className="app-brand"><span className="app-brand-mark">p</span> pay<span>tm</span></Link>
        <div className="app-nav-right">
          <span className="app-welcome">Hi, {account?.firstName ?? "there"}</span>
          <div className="account-menu" ref={accountMenuRef}>
            <button
              className="app-avatar account-menu-trigger"
              type="button"
              aria-label={`Account options for ${fullName}`}
              aria-haspopup="true"
              aria-expanded={accountMenuOpen}
              aria-controls="account-menu-popover"
              onClick={() => setAccountMenuOpen((isOpen) => !isOpen)}
            >
              {initials}
            </button>
            {accountMenuOpen && (
              <div className="account-menu-popover" id="account-menu-popover" aria-label="Account options">
                <div className="account-menu-profile">
                  <strong>{fullName}</strong>
                  {account?.username && <span>{account.username}</span>}
                </div>
                <Link
                  to="/account-settings"
                  className="account-menu-item"
                  onClick={() => setAccountMenuOpen(false)}
                >
                  Manage phone number
                </Link>
                <Link
                  to="/change-password"
                  className="account-menu-item"
                  onClick={() => setAccountMenuOpen(false)}
                >
                  Change password
                </Link>
                <button className="account-menu-item" type="button" onClick={signOut}>Sign out</button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="dashboard-intro">
          <div><span className="app-kicker">YOUR WALLET</span><h1>Good to see you, {account?.firstName ?? ""}</h1><p>Here’s what’s happening with your account today.</p></div>
          <span className="dashboard-date">PAYMENTS · PEOPLE · PEACE OF MIND</span>
        </div>

        {error && <div className="app-alert" role="alert">{error}</div>}

        <section className="balance-panel">
          <div className="balance-panel-copy">
            <span className="balance-label">AVAILABLE BALANCE</span>
            {loading ? <div className="balance-skeleton" aria-label="Loading balance" /> : <strong>{formatRupees(account?.balance)}</strong>}
            <span className="balance-note"><i /> Wallet balance</span>
          </div>
          <div className="balance-panel-action">
            <span className="balance-orbit balance-orbit-one" /><span className="balance-orbit balance-orbit-two" />
            <span className="balance-card-chip" aria-hidden="true" />
            <span className="balance-card-caption">PAYTM WALLET</span>
            <span className="balance-card-stars">•••• &nbsp; •••• &nbsp; ••••</span>
          </div>
        </section>

        <section className="transactions-section" aria-labelledby="transactions-title">
          <div className="section-heading">
            <div><span className="app-kicker">WALLET ACTIVITY</span><h2 id="transactions-title">Transactions</h2><p>Your sent and received payments.</p></div>
            <span className="people-count">{transactionsLoading ? "Loading…" : transactionsError ? "Unavailable" : `${transactionSummary.transactionCount} ${transactionSummary.transactionCount === 1 ? "transaction" : "transactions"}`}</span>
          </div>
          <div className="transaction-summary">
            <article className="transaction-summary-card"><span>Total sent</span><strong>{transactionsLoading ? "Loading…" : transactionsError ? "Unavailable" : formatRupees(transactionSummary.totalSent)}</strong><small>{transactionsLoading || transactionsError ? " " : `${transactionSummary.sentCount} payments`}</small></article>
            <article className="transaction-summary-card"><span>Total received</span><strong>{transactionsLoading ? "Loading…" : transactionsError ? "Unavailable" : formatRupees(transactionSummary.totalReceived)}</strong><small>{transactionsLoading || transactionsError ? " " : `${transactionSummary.receivedCount} payments`}</small></article>
          </div>
          {transactionsError && <div className="app-alert" role="alert">{transactionsError}</div>}
          {transactionsLoading ? <div className="transaction-empty">Loading transactions…</div> : transactionsError ? null : transactions.length === 0 ? (
            <div className="transaction-empty"><strong>No transactions yet</strong><p>Your sent and received payments will appear here.</p></div>
          ) : (
            <div className="transaction-list">
              {transactions.map((transaction) => {
                const isSent = transaction.direction === "sent";
                const counterpartyName = [transaction.counterparty.firstName, transaction.counterparty.lastName].filter(Boolean).join(" ");
                return (
                  <article className="transaction-row" key={transaction.id}>
                    <span className={`transaction-avatar ${isSent ? "transaction-avatar-sent" : "transaction-avatar-received"}`} aria-hidden="true">{isSent ? "↗" : "↙"}</span>
                    <div className="transaction-details">
                      <strong>{isSent ? "Sent to" : "Received from"} {counterpartyName}</strong>
                      <span>{transaction.counterparty.username} · {formatTransactionDate(transaction.createdAt)}</span>
                      {transaction.note && <p className="transaction-message">{transaction.note}</p>}
                    </div>
                    <strong className={`transaction-amount ${isSent ? "transaction-amount-sent" : "transaction-amount-received"}`}>{isSent ? "−" : "+"}{formatRupees(transaction.amount)}</strong>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="people-section">
          <div className="section-heading"><div><span className="app-kicker">QUICK TRANSFERS</span><h2>People</h2><p>Find someone and send money in a few taps.</p></div><span className="people-count">{recipients.length} {recipients.length === 1 ? "person" : "people"}</span></div>
          <label className="people-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, username or phone" aria-label="Search people by name, username, or full phone number" /><kbd>⌘ K</kbd></label>
          <p className="people-search-hint">For phone lookup, enter the full number with its country code.</p>

          {usersError && <div className="app-alert" role="alert">{usersError}</div>}
          {usersLoading ? <div className="people-loading">Finding people…</div> : recipients.length === 0 ? (
            <div className="people-empty"><span className="empty-icon">◎</span><strong>{query ? "No matches yet" : "No other accounts yet"}</strong><p>{query ? "Try another name or username." : "When more people join, you’ll find them here."}</p></div>
          ) : (
            <div className="people-grid">{recipients.map((person, index) => (
              <article className="person-card" key={person.id}>
                <div className={`person-avatar avatar-tone-${index % 5}`}>{person.firstName?.[0]?.toUpperCase() ?? "?"}</div>
                <div className="person-info"><strong>{person.firstName} {person.lastName}</strong><span>{person.username}</span></div>
                <button className="person-send" onClick={() => openTransfer(person)} aria-label={`Send money to ${person.firstName} ${person.lastName}`}>Send <span aria-hidden="true">↗</span></button>
              </article>
            ))}</div>
          )}
        </section>
        <footer className="dashboard-footer"><span>Paytm Wallet</span><span>Transfers are protected by your account session.</span></footer>
      </main>
    </div>
  );
};
