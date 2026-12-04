const loadComponent = async (selector, file) => {
  const element = document.querySelector(selector);

  if (!element) {
    console.error(`Element "${selector}" not found`);
    return;
  }

  try {
    const response = await fetch(file);

    if (!response.ok) {
      throw new Error(`Failed to load ${file} (${response.status})`);
    }

    element.innerHTML = await response.text();
  } catch (error) {
    console.error(error);
  }
};

const initLayout = async () => {
  await Promise.all([
    loadComponent(".navbar", "/navbar.html"),
    loadComponent(".beranda-container", "/header.html"),
    loadComponent(".card-section", "/card.html"),
    loadComponent(".ticket-container", "/tiket-saya.html"),
    loadComponent(".footer", "/footer.html"),
  ]);
};

initLayout();
