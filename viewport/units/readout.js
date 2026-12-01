(() => {
    const checksVhEqualsLvh = document.currentScript.hasAttribute('data-check-vh-equals-lvh');
    const units = ['vh', 'svh', 'lvh', 'dvh'];
    const readout = document.getElementById('readout');

    const probes = units.map((unit) => {
        const probe = document.createElement('div');
        probe.style.cssText = `position: absolute; top: 0; left: 0; width: 0; visibility: hidden; height: 100${unit}`;
        document.body.appendChild(probe);
        return probe;
    });

    function update () {
        const heights = Object.fromEntries(units.map((unit, index) => [unit, probes[index].getBoundingClientRect().height]));
        const lines = units.map((unit) => `100${unit}: ${heights[unit]}`);
        lines.push(`innerHeight: ${window.innerHeight}`);

        if (checksVhEqualsLvh) {
            const passed = heights.vh === heights.lvh;
            readout.dataset.result = passed ? 'pass' : 'fail';
            lines.push(passed ? 'PASS: 100vh equals 100lvh' : 'FAIL: 100vh does not equal 100lvh');
        }

        readout.textContent = lines.join('\n');
    }

    const bottomButton = document.querySelector('.bottom-button');
    let clickCount = 0;
    bottomButton.addEventListener('click', () => {
        clickCount += 1;
        bottomButton.textContent = `Clicked ${clickCount} ${clickCount === 1 ? 'time' : 'times'}`;
    });

    update();
    setInterval(update, 500);
})();
