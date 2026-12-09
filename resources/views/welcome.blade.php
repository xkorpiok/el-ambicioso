<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>El Ambicioso</title>
        <link rel="icon" type="image/png" href="{{ asset('images/ambicioso-logo.png') }}">

        <script>
            window.reverbConfig = @json([
                'key' => config('broadcasting.connections.reverb.key'),
                'wsPort' => app()->isLocal() ? config('reverb.servers.reverb.port') : request()->getPort(),
            ]);
        </script>
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.jsx'])
    </head>
    <body>
        <div id="app"></div>
    </body>
</html>
