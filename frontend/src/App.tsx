import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

function Register() {
  return <main className="min-h-screen bg-slate-50 p-6"><section className="mx-auto max-w-md rounded-3xl bg-white p-8 shadow-xl"><p className="font-bold text-indigo-700">Evently</p><h1 className="mt-8 text-3xl font-bold text-slate-900">Create your account</h1><p className="mt-2 text-slate-600">Frontend foundation is ready for the registration flow.</p></section></main>
}

function App() {
  return <BrowserRouter><Routes><Route path="/register" element={<Register />} /><Route path="*" element={<Navigate to="/register" replace />} /></Routes></BrowserRouter>
}

export default App
