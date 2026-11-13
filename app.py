"""
SPEAKUP Application Factory and Entry Point
Creates and configures the Flask application, registers blueprints,
attaches database teardown handlers, and defines custom error pages.
"""

from flask import Flask, render_template
from config import Config
from db import close_db
from routes.auth import auth_bp
from routes.main import main_bp
from routes.profile import profile_bp
from routes.chat import chat_bp

def create_app():
    """
    Application factory pattern.
    Instantiates Flask app, loads configuration, and registers blueprints.
    """
    app = Flask(__name__)
    app.config.from_object(Config)

    # Ensure database connection is closed after every request
    app.teardown_appcontext(close_db)

    # Register modular blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(main_bp)
    app.register_blueprint(profile_bp)
    app.register_blueprint(chat_bp)

    # Register error handlers for clean 404 and 500 pages
    @app.errorhandler(404)
    def handle_not_found(e):
        return render_template('404.html'), 404

    @app.errorhandler(500)
    def handle_server_error(e):
        return render_template('500.html'), 500

    return app

if __name__ == '__main__':
    app = create_app()
    # Run development server
    app.run(debug=True, host='127.0.0.1', port=5000)
