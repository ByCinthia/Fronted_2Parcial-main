import { useNavigate } from "react-router-dom";
import "./landing.css";

import satin from "../../assets/satin.png";
import blusasCuadrado from "../../assets/blusas_cuadrado.jpg";
import blusasOnly from "../../assets/blusas_only.jpg";
import vestidoNegro from "../../assets/vestido_negro.jpg";

export default function Home() {
  const navigate = useNavigate();
  const gallery = [blusasCuadrado, blusasOnly, vestidoNegro]; // las 3 imágenes de la prenda

  return (
    <div
      className="landing-page"
      style={{
        backgroundImage: `url(${satin})`,
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
      }}
    >
      <header className="header">
        <div className="logo-container">
          <h1 className="logo-title">Éclat Studio</h1>
          <p className="logo-slogan">Ropa con alma · Estilo que resalta</p>
        </div>

        <button className="login-button" onClick={() => navigate("/login")}>
          INICIAR SESIÓN
        </button>
      </header>

      <main className="content-box center-content" role="main">
        <section className="left-section centered">
          {/* Frase central única */}
          <div className="global-caption">
            Vístete de <strong>momentos</strong>, crea <strong>recuerdos</strong>
          </div>

          <div className="image-grid" aria-label="Galería destacada">
            <div className="image-one gallery-item">
              <img src={gallery[0]} alt="prenda 1" />
            </div>

            <div className="image-two gallery-item">
              <img src={gallery[1]} alt="prenda 2" />
            </div>

            <div className="image-three gallery-item">
              <img src={gallery[2]} alt="prenda 3" />
            </div>
          </div>

          {/* Botón TIENDA centrado debajo del grid (con su frase) */}
          <div className="centered-explore">
            <p className="explore-text">Explora los productos y añade al carrito</p>
            <button className="login-button shop-button" onClick={() => navigate("/shop")}>
              TIENDA
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}