(function () {
            let loaderClosed = false;
            window.__hideLoader = function () {
                if (loaderClosed) return;
                loaderClosed = true;
                const loader = document.getElementById('loader');
                if (!loader) return;
                loader.style.opacity = '0';
                setTimeout(function () {
                    loader.style.visibility = 'hidden';
                    loader.style.display = 'none';
                }, 400);
            };
            window.__showError = function (msg) {
                window.__hideLoader();
                const banner = document.getElementById('error-banner');
                if (banner) {
                    banner.textContent = msg;
                    banner.classList.remove('hidden');
                }
            };
            window.onerror = function (message, source, lineno, colno) {
                const detail = lineno ? ' (baris ' + lineno + ':' + colno + ')' : '';
                window.__showError('Error: ' + message + detail);
                return false;
            };
            window.addEventListener('unhandledrejection', function (event) {
                const reason = event && event.reason ? (event.reason.message || String(event.reason)) : 'Unknown promise error';
                window.__showError('Error: ' + reason);
            });
            setTimeout(function () {
                window.__hideLoader();
            }, 4000);
        })();
