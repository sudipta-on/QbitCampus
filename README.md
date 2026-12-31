<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/qbitcampus-logo-dark.svg" />
  <img src="public/brand/qbitcampus-logo-light.svg" alt="QbitCampus" width="340" />
</picture>

**Learn quantum computing by building it.**

Free, interactive simulators and Qiskit courses that run in your browser.

[![Deploy](https://github.com/sudipta-on/QbitCampus/actions/workflows/deploy.yml/badge.svg)](https://github.com/sudipta-on/QbitCampus/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b57d0)](LICENSE)

[Open QbitCampus](https://sudipta-on.github.io/QbitCampus/) &nbsp;|&nbsp; [Report a problem](https://github.com/sudipta-on/QbitCampus/issues)

</div>

![The circuit composer, showing a Bell pair with its Qiskit code, probabilities and Q-sphere](docs/images/composer.jpg)

## About

QbitCampus teaches quantum computing by letting you try each idea as you meet it. Build a circuit and watch its state change, send photons past an eavesdropper, or look inside a quantum computer, then read the theory in a full Qiskit notebook.

There is nothing to install and no account to create. It is made for students of physics, computer science and engineering, for teachers who want something to show in class, and for anyone curious enough to try.

## Features

### Circuit composer

Drag gates onto as many as six qubits and see the result at once.

- Drop controls on any gate, or an `if` that makes it wait for a measured bit or register.
- Step through a circuit, or place a phase disc to see the state at any point in it.
- View probabilities, counts, the statevector, the Q-sphere and expectation values.
- Edit the circuit as Qiskit code, and export Qiskit, OpenQASM 3, PNG, SVG or CSV.
- Start from ready-made circuits such as TwoLocal, EfficientSU2, QAOA and feature maps.
- Tune a circuit's angles to minimise an observable, the idea behind VQE and QAOA.
- Add gate errors and T₁ and T₂ relaxation to see what noise does.

### Playground

| | |
| :---: | :---: |
| ![Bloch sphere tool](docs/images/bloch-sphere.jpg) | ![BB84 tool](docs/images/bb84.jpg) |
| **Bloch sphere.** Apply gates, rotate about any axis and measure in X, Y or Z. | **BB84 key exchange.** Share a key photon by photon, and catch Eve listening in. |
| ![Fourier transform tool](docs/images/fourier-transform.jpg) | ![Hardware page](docs/images/hardware.jpg) |
| **Fourier transform.** Untwist a wave to find its hidden rhythm. | **Quantum hardware.** Explore superconducting, trapped-ion, neutral-atom and photonic machines in 3D, and see how ions and atoms are caught. |

The hardware page also has maps of IBM's processor families, from Falcon to Nighthawk, with published error rates and coherence times where they are available.

### Courses

| Course | Level | Time |
| --- | --- | --- |
| Introduction to Quantum Computing | Beginner | About 4 hours |
| Variational Quantum Eigensolver (VQE) | Intermediate | About 6 hours |

Each course is a Qiskit notebook that you can read on the site, run in Google Colab or download. A short quiz at the end picks different questions each time.

### Everywhere

Light and dark themes, layouts for phones and large screens, keyboard support, and pages that keep working offline after a first visit.

## Run it locally

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/sudipta-on/QbitCampus.git
cd QbitCampus
npm install
npm run dev
```

Then open the address shown in the terminal.

| Command | Use |
| --- | --- |
| `npm run dev` | Start the site while you edit it |
| `npm run build` | Build the finished site into `dist/` |
| `npm run preview` | Look at the finished site |
| `npm run lint` | Check the code |

## How it is made

| Part | Built with |
| --- | --- |
| Interface | React 19, TypeScript, Tailwind CSS 4, Framer Motion |
| 3D scenes | three.js through React Three Fiber |
| Simulation | Exact simulators written in TypeScript, running on the visitor's device |
| Courses | Jupyter notebooks with Qiskit |
| Build and hosting | Vite 8, GitHub Actions, GitHub Pages |

[PROJECT.md](PROJECT.md) explains every folder and which file to open for a change.

## Publishing

<details>
<summary><b>GitHub Pages</b></summary>

In the repository's Pages settings, set the source to GitHub Actions. Every push to `main` then builds and publishes the site through `.github/workflows/deploy.yml`. The address comes from GitHub, so renaming the repository or adding a domain needs no change in the code.

</details>

<details>
<summary><b>Cloudflare Pages</b></summary>

Set the build command to `npm run build` and the output folder to `dist`. The site uses the project's `pages.dev` address. For your own domain, set `SITE_URL` to it, such as `https://example.org/`, in the environment variables.

</details>

<details>
<summary><b>Your own server</b></summary>

`docker-compose.yml` starts nginx as a load balancer, three copies of the site, and Redis, which holds the compressed files they share.

```bash
SITE_URL=https://example.org/ docker compose up --build -d
docker compose up -d --scale web=5
```

It listens on port 8080; set `PORT` to change that. Put HTTPS in front of it before opening it to visitors.

</details>

<details>
<summary><b>Contact and bug report forms</b></summary>

Messages are sent through [Web3Forms](https://web3forms.com). Give the build your access key:

| Where you build | Setting |
| --- | --- |
| Your computer | `VITE_WEB3FORMS_KEY=…` in `.env.local` |
| GitHub | A repository secret named `WEB3FORMS_KEY` |
| Cloudflare Pages | An environment variable named `VITE_WEB3FORMS_KEY` |

The key is part of the built site, because the visitor's browser sends the message. Web3Forms is designed this way: the key can only send messages to your inbox. Without one, the forms can't send.

</details>

## Contributing

Corrections, ideas and new material are welcome. [Open an issue](https://github.com/sudipta-on/QbitCampus/issues) to report a mistake or suggest a change, and please do so before starting on anything large.

## Author

**Sudipta Majumder**, CSIR Fellow and research scholar in the Department of Physics, IIT Kharagpur. Works on quantum computing, quantum information and quantum machine learning.

[Portfolio](https://sudipta-on.github.io/) &nbsp;|&nbsp; [LinkedIn](https://www.linkedin.com/in/sudipta-majumder/) &nbsp;|&nbsp; [GitHub](https://github.com/sudipta-on)

## Acknowledgements

QbitCampus uses [Qiskit](https://www.ibm.com/quantum/qiskit) in its courses and is not affiliated with IBM. Generative AI tools helped write parts of the code and text. The author reviews the physics and the teaching material.

## License

Released under the [MIT License](LICENSE).
