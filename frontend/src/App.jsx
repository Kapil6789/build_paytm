import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { Signup } from "./pages/Signup"
import { Signin } from "./pages/Signin"
import { Dashboard } from "./pages/Dashboard"
import {SendMoney} from "./pages/SendMoney"
import { ChangePassword } from "./pages/ChangePassword";
import { AccountSettings } from "./pages/AccountSettings";

function App() {

  return (
    <>

      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/signin" replace />} />
          <Route path="/signup" element={<Signup />}></Route>
          <Route path="/signin" element={<Signin />}></Route>
          <Route path="/dashboard" element={<Dashboard />}></Route>
          <Route path="/sendmoney" element={<SendMoney />}></Route>
          <Route path="/change-password" element={<ChangePassword />}></Route>
          <Route path="/account-settings" element={<AccountSettings />}></Route>

        </Routes>
      </BrowserRouter>

    </>
  )
}

export default App
