"use client";

import { Billboard, Edges, OrbitControls, QuadraticBezierLine, RoundedBox, Text } from "@react-three/drei";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import {
  alturaProceso,
  ESCRITORIO,
  FIGURAS_MAX,
  FRANJA_GENTE,
  medidasOficina,
  rejilla,
  type Oficina,
} from "@/lib/mapa/oficinas";
import { leerTokens, type Seleccion, type Tokens } from "./tipos";

const ALTO_PISO = 0.2;
const ALTO_MURO = 1.3;
/** Roboto de la marca, servida desde /public: el texto 3D no descarga fuentes de otros sitios. */
const FUENTE = "/fonts/Roboto-Bold.ttf";

/** Etiqueta que siempre mira a la cámara. */
function Etiqueta({
  texto,
  y,
  color,
  contorno,
  tamano = 0.32,
}: {
  texto: string;
  y: number;
  color: string;
  contorno: string;
  tamano?: number;
}) {
  return (
    <Billboard position={[0, y, 0]}>
      <Text font={FUENTE} fontSize={tamano} color={color} outlineWidth={tamano * 0.14} outlineColor={contorno} anchorY="bottom">
        {texto}
      </Text>
    </Billboard>
  );
}

type Props = {
  oficinas: Oficina[];
  general: boolean;
  seleccion: Seleccion | null;
  onSeleccion: (s: Seleccion | null) => void;
};

/** En pantallas angostas (celular) aleja la cámara para que la oficina quepa a lo ancho. */
function AjusteCamara({ distancia }: { distancia: number }) {
  const ancho = useThree((s) => s.size.width);
  const alto = useThree((s) => s.size.height);
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { camera, controls } = get();
    const factor = 1 / Math.min(1, Math.max(0.45, ancho / alto / 1.15));
    camera.position.set(0, distancia * 0.75 * factor, distancia * factor);
    camera.lookAt(0, 0, 0);
    (controls as { update?: () => void } | null)?.update?.();
  }, [ancho, alto, distancia, get]);
  return null;
}

function hayWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Dónde queda cada escritorio y cada grupo de gente dentro de su oficina (coordenadas del mundo). */
function distribuir(oficinas: Oficina[]) {
  const medidas = oficinas.map((o) => medidasOficina(o.procesos.length));
  const celda = Math.max(...medidas.map((m) => Math.max(m.ancho, m.fondo)), 6) + 3;
  const origenes = rejilla(oficinas.length, celda, 4);
  return oficinas.map((o, i) => {
    const [ox, oz] = origenes[i];
    const { ancho, fondo } = medidas[i];
    // Escritorios al fondo; la franja del frente es para la gente.
    const zEscritorios = oz - FRANJA_GENTE / 2;
    const escritorios = rejilla(o.procesos.length, ESCRITORIO).map(([x, z], j) => ({
      proceso: o.procesos[j],
      pos: [ox + x, zEscritorios + z] as [number, number],
    }));
    const conGente = o.cargos.filter((c) => c.personas > 0);
    const zGente = oz + fondo / 2 - FRANJA_GENTE / 2;
    const paso = Math.min(1.6, (ancho - 1) / Math.max(conGente.length, 1));
    const grupos = conGente.map((c, j) => ({
      cargo: c,
      indice: o.cargos.indexOf(c),
      pos: [ox + (j - (conGente.length - 1) / 2) * paso, zGente] as [number, number],
      paso,
    }));
    return { oficina: o, origen: [ox, oz] as [number, number], ancho, fondo, escritorios, grupos, celda };
  });
}

function punteroMano(activo: boolean) {
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (activo) document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      document.body.style.cursor = "";
    },
  };
}

function Escritorio({
  x,
  z,
  proceso,
  color,
  colorModelo,
  seleccionado,
  etiqueta,
  tokens,
  onClick,
}: {
  x: number;
  z: number;
  proceso: Oficina["procesos"][number];
  color: string;
  colorModelo: string | null;
  seleccionado: boolean;
  etiqueta: boolean;
  tokens: Tokens;
  onClick: () => void;
}) {
  const [encima, setEncima] = useState(false);
  const alto = alturaProceso(proceso.actividades);
  const puntero = punteroMano(true);
  return (
    <group position={[x, ALTO_PISO, z]}>
      <RoundedBox
        args={[1.6, alto, 1.1]}
        radius={0.08}
        position={[0, alto / 2, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={(e) => {
          puntero.onPointerOver(e);
          setEncima(true);
        }}
        onPointerOut={() => {
          puntero.onPointerOut();
          setEncima(false);
        }}
      >
        <meshStandardMaterial color={color} roughness={0.55} emissive={tokens.primario} emissiveIntensity={encima ? 0.18 : 0} />
        {seleccionado && <Edges color={tokens.primarioOscuro} lineWidth={3} />}
      </RoundedBox>
      {/* Pantalla sobre el escritorio: aparece cuando el proceso ya tiene modelo BPMN. */}
      {colorModelo && (
        <mesh position={[0, alto + 0.28, -0.3]} castShadow>
          <boxGeometry args={[0.8, 0.5, 0.06]} />
          <meshStandardMaterial color={colorModelo} roughness={0.4} />
        </mesh>
      )}
      {(etiqueta || encima || seleccionado) && (
        <Etiqueta
          texto={proceso.codigo}
          y={alto + (colorModelo ? 0.65 : 0.2)}
          color={seleccionado ? tokens.pagina : tokens.primario}
          contorno={seleccionado ? tokens.primario : tokens.pagina}
        />
      )}
    </group>
  );
}

/** Personas de un cargo: figuras sin cara ni nombre, una por persona hasta un máximo. */
function GrupoCargo({
  x,
  z,
  ancho,
  color,
  personas,
  seleccionado,
  tokens,
  onClick,
}: {
  x: number;
  z: number;
  ancho: number;
  color: string;
  personas: number;
  seleccionado: boolean;
  tokens: Tokens;
  onClick: () => void;
}) {
  const n = Math.min(personas, FIGURAS_MAX);
  const puntero = punteroMano(true);
  const posiciones = rejilla(n, Math.min(0.45, ancho / 3), 3);
  return (
    <group
      position={[x, ALTO_PISO, z]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      {...puntero}
    >
      {posiciones.map(([px, pz], i) => (
        <group key={i} position={[px, 0, pz]}>
          <mesh position={[0, 0.32, 0]} castShadow>
            <capsuleGeometry args={[0.13, 0.32, 4, 12]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow>
            <sphereGeometry args={[0.12, 16, 16]} />
            <meshStandardMaterial color={tokens.piel} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {/* Área de toque generosa para el celular. */}
      <mesh position={[0, 0.45, 0]} visible={false}>
        <boxGeometry args={[Math.max(ancho * 0.9, 0.8), 0.9, 1.4]} />
      </mesh>
      {seleccionado && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.55, 0.65, 32]} />
          <meshBasicMaterial color={tokens.primario} />
        </mesh>
      )}
      {personas > FIGURAS_MAX && (
        <Etiqueta texto={String(personas)} y={1.05} color={tokens.terciario} contorno={tokens.pagina} tamano={0.26} />
      )}
    </group>
  );
}

export default function Escena({ oficinas, general, seleccion, onSeleccion }: Props) {
  // Solo corre en el navegador (se importa con ssr: false): lee los tokens de marca del documento.
  const tokens = useMemo(() => leerTokens(getComputedStyle(document.documentElement)), []);
  const webgl = useMemo(() => hayWebGL(), []);
  const plano = useMemo(() => distribuir(oficinas), [oficinas]);
  const filas = Math.ceil(oficinas.length / 4);
  const columnas = Math.min(oficinas.length, 4);
  const celda = plano[0]?.celda ?? 10;
  const extension = Math.max(columnas, filas) * celda;
  const distancia = Math.max(9, extension * (general ? 0.95 : 0.9));

  const colorEstado = (e: Oficina["procesos"][number]["levantamiento"]) => (e ? tokens.estados[e] : tokens.sinEstado);
  const coloresCargo = [tokens.terciario, tokens.info, tokens.exito, tokens.alerta, tokens.primarioOscuro, tokens.gris];

  if (!webgl) {
    return (
      <p className="grid h-full place-items-center p-6 text-center text-sm text-texto-suave">
        Este navegador no puede mostrar la vista 3D. La misma información está en la lista en texto.
      </p>
    );
  }

  return (
    <Canvas
      shadows
      flat
      dpr={[1, 2]}
      camera={{ position: [0, distancia * 0.75, distancia], fov: 42 }}
      onPointerMissed={() => onSeleccion(null)}
      className="touch-none"
    >
      <color attach="background" args={[tokens.lavanda]} />
      <ambientLight intensity={1.6} />
      <hemisphereLight args={[tokens.pagina, tokens.bordeBaldosa, 0.6]} />
      <directionalLight
        position={[8, 14, 10]}
        intensity={1.3}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-extension}
        shadow-camera-right={extension}
        shadow-camera-top={extension}
        shadow-camera-bottom={-extension}
      />
      {/* Suelo general */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[extension * 3, extension * 3]} />
        <meshStandardMaterial color={tokens.lavanda} />
      </mesh>

      {plano.map(({ oficina, origen: [ox, oz], ancho, fondo, escritorios, grupos }) => {
        const elegida = seleccion?.tipo === "oficina" && seleccion.codigo === oficina.codigo;
        const altura = new Map(escritorios.map((d) => [d.proceso.codigo, alturaProceso(d.proceso.actividades)]));
        const posicion = new Map(escritorios.map((d) => [d.proceso.codigo, d.pos]));
        return (
          <group key={oficina.codigo}>
            {/* Piso de la oficina: tocarlo la elige. */}
            <mesh
              position={[ox, ALTO_PISO / 2, oz]}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                onSeleccion({ tipo: "oficina", codigo: oficina.codigo });
              }}
              {...punteroMano(true)}
            >
              <boxGeometry args={[ancho, ALTO_PISO, fondo]} />
              <meshStandardMaterial color={tokens.baldosa} roughness={0.9} />
              <Edges color={elegida ? tokens.primario : tokens.bordeBaldosa} lineWidth={elegida ? 3 : 1} />
            </mesh>
            {/* Franja de la gente */}
            <mesh position={[ox, ALTO_PISO + 0.005, oz + fondo / 2 - FRANJA_GENTE / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[ancho - 0.4, FRANJA_GENTE - 0.4]} />
              <meshStandardMaterial color={tokens.pagina} roughness={0.9} />
            </mesh>
            {/* Muros bajos: fondo e izquierda, para que se vea como oficina sin tapar el interior. */}
            <mesh position={[ox, ALTO_PISO + ALTO_MURO / 2, oz - fondo / 2 + 0.06]} castShadow receiveShadow>
              <boxGeometry args={[ancho, ALTO_MURO, 0.12]} />
              <meshStandardMaterial color={tokens.muro} roughness={0.8} />
            </mesh>
            <mesh position={[ox - ancho / 2 + 0.06, ALTO_PISO + ALTO_MURO / 2, oz]} castShadow receiveShadow>
              <boxGeometry args={[0.12, ALTO_MURO, fondo]} />
              <meshStandardMaterial color={tokens.muro} roughness={0.8} />
            </mesh>
            {/* Franja magenta de marca sobre el muro del fondo */}
            <mesh position={[ox, ALTO_PISO + ALTO_MURO + 0.04, oz - fondo / 2 + 0.06]}>
              <boxGeometry args={[ancho, 0.08, 0.14]} />
              <meshStandardMaterial color={tokens.primario} />
            </mesh>
            {/* Letrero del área sobre el muro del fondo: siempre de frente a la cámara. */}
            <Billboard position={[ox, ALTO_PISO + ALTO_MURO + 0.35, oz - fondo / 2]}>
              <Text
                font={FUENTE}
                fontSize={Math.min(0.55, ancho / 12)}
                maxWidth={ancho}
                textAlign="center"
                anchorY="bottom"
                color={elegida ? tokens.primario : tokens.titulo}
                outlineWidth={0.05}
                outlineColor={tokens.pagina}
              >
                {oficina.nombre}
              </Text>
            </Billboard>

            {escritorios.map(({ proceso, pos: [x, z] }) => (
              <Escritorio
                key={proceso.codigo}
                x={x}
                z={z}
                proceso={proceso}
                color={colorEstado(proceso.levantamiento)}
                colorModelo={proceso.modelo ? tokens.estados[proceso.modelo] : null}
                seleccionado={seleccion?.tipo === "proceso" && seleccion.codigo === proceso.codigo}
                etiqueta={!general || oficinas.length <= 4}
                tokens={tokens}
                onClick={() => onSeleccion({ tipo: "proceso", codigo: proceso.codigo, area: oficina.codigo })}
              />
            ))}

            {grupos.map(({ cargo, indice, pos: [x, z], paso }) => (
              <GrupoCargo
                key={cargo.nombre}
                x={x}
                z={z}
                ancho={paso}
                color={coloresCargo[indice % coloresCargo.length]}
                personas={cargo.personas}
                seleccionado={seleccion?.tipo === "cargo" && seleccion.area === oficina.codigo && seleccion.nombre === cargo.nombre}
                tokens={tokens}
                onClick={() => onSeleccion({ tipo: "cargo", nombre: cargo.nombre, area: oficina.codigo })}
              />
            ))}

            {oficina.relaciones.map((r) => {
              const a = posicion.get(r.origen)!;
              const b = posicion.get(r.destino)!;
              const ya = ALTO_PISO + altura.get(r.origen)!;
              const yb = ALTO_PISO + altura.get(r.destino)!;
              const resaltada =
                seleccion?.tipo === "proceso" && (seleccion.codigo === r.origen || seleccion.codigo === r.destino);
              const largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
              // Desvío lateral: la ida y la vuelta entre dos procesos no se montan una sobre otra.
              const dx = -(b[1] - a[1]) / largo * 0.45;
              const dz = (b[0] - a[0]) / largo * 0.45;
              return (
                <group key={`${r.origen}-${r.destino}`}>
                  <QuadraticBezierLine
                    start={[a[0], ya, a[1]]}
                    end={[b[0], yb, b[1]]}
                    mid={[(a[0] + b[0]) / 2 + dx, Math.max(ya, yb) + 0.8 + largo * 0.25, (a[1] + b[1]) / 2 + dz]}
                    color={resaltada ? tokens.primarioOscuro : tokens.primario}
                    lineWidth={resaltada ? 3.5 : 2}
                    dashed={r.certeza === "inferido"}
                    dashSize={0.25}
                    gapSize={0.18}
                  />
                  {/* Punto de llegada: el sentido de la relación. */}
                  <mesh position={[b[0], yb + 0.08, b[1]]}>
                    <sphereGeometry args={[0.12, 16, 16]} />
                    <meshBasicMaterial color={tokens.primario} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}

      <AjusteCamara distancia={distancia} />
      <OrbitControls
        makeDefault
        enableDamping
        target={[0, 0, 0]}
        minDistance={4}
        maxDistance={distancia * 2.5}
        maxPolarAngle={Math.PI / 2.15}
      />
    </Canvas>
  );
}
