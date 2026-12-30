import { BrowserRouter } from "react-router-dom";
import RoutesConfig from "./routes";
import Providers from "./providers";
import Header from "../components/Header";
import Footer from "../components/Footer";
import CartFab from "../components/CartFab";
import CompareBar from "../components/CompareBar";
import ScrollTopFab from "../components/ScrollTopFab";

const BASE = "/Car-Parts-Shop.github.io";

export default function App() {
  return (
    <Providers>
      <BrowserRouter basename={BASE}>
        <div className="min-vh-100 d-flex flex-column">
          <Header />

          <main className="container-fluid px-0 flex-grow-1">
            <RoutesConfig />
          </main>

          <Footer />
          <ScrollTopFab />
          <CartFab />
          <CompareBar />
        </div>
      </BrowserRouter>
    </Providers>
  );
}
