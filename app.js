require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const app = express();

// MongoDB connection
mongoose.connect('mongodb://127.0.0.1:27017/campusMarketplace', {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));

// Cloudinary configuration
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.SESSION_SECRET
});

// Multer storage configuration for Cloudinary
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'campus-marketplace',
        allowed_formats: ['jpg', 'jpeg', 'png'],
        transformation: [{ width: 500, height: 500, crop: 'limit' }]
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Models
const User = require('./models/User');
const Item = require('./models/Items');
const Message = require('./models/Message');

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');
app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false }
}));

// Custom middleware to check if user is logged in
const requireLogin = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/select-role');
    }
    next();
};

// Routes
app.get('/', (req, res) => {
    if (req.session.user) {
        return res.redirect(`/${req.session.user.role}-dashboard`);
    }
    res.redirect('/select-role');
});

// Role Selection
app.get('/select-role', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('role-selector', { user: null, error: null });
});

app.get('/select-role-signup', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('role-selector-signup', { user: null, error: null });
});

// Buyer Auth Routes
app.get('/buyer-login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('buyer-login', { user: null, error: null });
});

app.post('/buyer-login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username, role: 'buyer' });
        
        if (!user) {
            return res.render('buyer-login', { user: null, error: 'Invalid username' });
        }
        
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.render('buyer-login', { user: null, error: 'Invalid password' });
        }
        
        req.session.user = user;
        res.redirect('/buyer-dashboard');
    } catch (err) {
        console.error(err);
        res.render('buyer-login', { user: null, error: 'An error occurred during login' });
    }
});

app.get('/buyer-signup', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('buyer-signup', { user: null, error: null });
});

app.post('/buyer-signup', async (req, res) => {
    try {
        const { username, email, campus, password, confirmPassword } = req.body;
        
        if (password !== confirmPassword) {
            return res.render('buyer-signup', { user: null, error: 'Passwords do not match' });
        }
        
        const existingUser = await User.findOne({ $or: [{ username }, { email }] });
        if (existingUser) {
            return res.render('buyer-signup', { user: null, error: 'Username or email already exists' });
        }
        
        const newUser = new User({ 
            username, 
            email, 
            campus, 
            password, 
            role: 'buyer' 
        });
        await newUser.save();
        
        req.session.user = newUser;
        res.redirect('/buyer-dashboard');
    } catch (err) {
        console.error(err);
        res.render('buyer-signup', { user: null, error: 'An error occurred during signup' });
    }
});

// Seller Auth Routes
app.get('/seller-login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('seller-login', { user: null, error: null });
});

app.post('/seller-login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const user = await User.findOne({ username, role: 'seller' });
        
        if (!user) {
            return res.render('seller-login', { user: null, error: 'Invalid username' });
        }
        
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.render('seller-login', { user: null, error: 'Invalid password' });
        }
        
        req.session.user = user;
        res.redirect('/seller-dashboard');
    } catch (err) {
        console.error(err);
        res.render('seller-login', { user: null, error: 'An error occurred during login' });
    }
});

app.get('/seller-signup', (req, res) => {
    if (req.session.user) {
        return res.redirect('/');
    }
    res.render('seller-signup', { user: null, error: null });
});

app.post('/seller-signup', async (req, res) => {
    try {
        const { username, email, campus, password, confirmPassword } = req.body;
        
        if (password !== confirmPassword) {
            return res.render('seller-signup', { user: null, error: 'Passwords do not match' });
        }
        
        const existingUser = await User.findOne({ $or: [{ username }, { email }] });
        if (existingUser) {
            return res.render('seller-signup', { user: null, error: 'Username or email already exists' });
        }
        
        const newUser = new User({ 
            username, 
            email, 
            campus, 
            password, 
            role: 'seller' 
        });
        await newUser.save();
        
        req.session.user = newUser;
        res.redirect('/seller-dashboard');
    } catch (err) {
        console.error(err);
        res.render('seller-signup', { user: null, error: 'An error occurred during signup' });
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/select-role');
});

// Profile Routes
app.get('/edit-profile', requireLogin, (req, res) => {
    res.render('edit-profile', { 
        user: req.session.user, 
        error: null,
        success: null
    });
});

app.post('/edit-profile', requireLogin, upload.single('profileImage'), async (req, res) => {
    try {
        const { username, email, campus } = req.body;
        const user = await User.findById(req.session.user._id);
        
        // Check if username or email already exists (excluding current user)
        const existingUser = await User.findOne({
            $and: [
                { _id: { $ne: user._id } },
                { $or: [{ username }, { email }] }
            ]
        });
        
        if (existingUser) {
            return res.render('edit-profile', { 
                user: req.session.user, 
                error: 'Username or email already exists',
                success: null
            });
        }
        
        // Update user fields
        user.username = username;
        user.email = email;
        user.campus = campus;
        
        // Update profile image if uploaded
        if (req.file) {
            // Delete old profile image if it exists
            if (user.profileImage) {
                try {
                    await cloudinary.uploader.destroy(user.profileImagePublicId);
                } catch (err) {
                    console.error('Error deleting old profile image:', err);
                }
            }
            user.profileImage = req.file.path;
            user.profileImagePublicId = req.file.filename;
        }
        
        await user.save();
        
        // Update session with new user data
        req.session.user = user;
        
        res.render('edit-profile', { 
            user: req.session.user, 
            error: null,
            success: 'Profile updated successfully!'
        });
    } catch (err) {
        console.error(err);
        res.render('edit-profile', { 
            user: req.session.user, 
            error: 'Error updating profile',
            success: null
        });
    }
});

// Search functionality
app.get('/search', requireLogin, async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) {
            return res.redirect('/buyer-dashboard');
        }

        const items = await Item.find({
            campus: req.session.user.campus,
            status: 'available',
            $or: [
                { title: { $regex: query, $options: 'i' } },
                { description: { $regex: query, $options: 'i' } },
                { sellerUsername: { $regex: query, $options: 'i' } }
            ]
        });

        res.render('buyer-dashboard', {
            user: req.session.user,
            items,
            searchQuery: query,
            error: null
        });
    } catch (err) {
        console.error(err);
        res.render('buyer-dashboard', {
            user: req.session.user,
            items: [],
            error: 'Error searching items'
        });
    }
});

// Buyer Routes
app.get('/buyer-dashboard', requireLogin, async (req, res) => {
    if (req.session.user.role !== 'buyer') {
        return res.redirect('/seller-dashboard');
    }
    
    try {
        const items = await Item.find({ 
            campus: req.session.user.campus, 
            status: 'available' 
        }).sort({ createdAt: -1 });
        
        res.render('buyer-dashboard', { 
            user: req.session.user, 
            items,
            searchQuery: null,
            error: null
        });
    } catch (err) {
        console.error(err);
        res.render('buyer-dashboard', { 
            user: req.session.user, 
            items: [], 
            error: 'Error loading items' 
        });
    }
});

// Seller Routes
app.get('/seller-dashboard', requireLogin, async (req, res) => {
    if (req.session.user.role !== 'seller') {
        return res.redirect('/buyer-dashboard');
    }
    
    try {
        const items = await Item.find({ seller: req.session.user._id });
        res.render('seller-dashboard', { 
            user: req.session.user, 
            items,
            error: null
        });
    } catch (err) {
        console.error(err);
        res.render('seller-dashboard', { 
            user: req.session.user, 
            items: [], 
            error: 'Error loading your items' 
        });
    }
});

app.get('/post-item', requireLogin, (req, res) => {
    if (req.session.user.role !== 'seller') {
        return res.redirect('/buyer-dashboard');
    }
    res.render('post-item', { 
        user: req.session.user, 
        error: null 
    });
});

app.post('/post-item', requireLogin, upload.array('images', 5), async (req, res) => {
    if (req.session.user.role !== 'seller') {
        return res.redirect('/buyer-dashboard');
    }
    
    try {
        const { title, description, price, category } = req.body;
        
        // Get image URLs from uploaded files
        const images = req.files.map(file => file.path);
        
        const newItem = new Item({
            title,
            description,
            price,
            category,
            campus: req.session.user.campus,
            seller: req.session.user._id,
            sellerUsername: req.session.user.username,
            images, // Add images to the item
            createdAt: new Date()
        });
        
        await newItem.save();
        res.redirect('/seller-dashboard');
    } catch (err) {
        console.error(err);
        
        // Delete uploaded files if there was an error
        if (req.files) {
            for (const file of req.files) {
                await cloudinary.uploader.destroy(file.filename);
            }
        }
        
        res.render('post-item', { 
            user: req.session.user, 
            error: 'Error posting item' 
        });
    }
});

// Item Detail Route
app.get('/item/:id', requireLogin, async (req, res) => {
    try {
        const item = await Item.findById(req.params.id);
        if (!item) {
            return res.status(404).render('404', { user: req.session.user });
        }
        
        res.render('item-detail', {
            user: req.session.user,
            item,
            error: null
        });
    } catch (err) {
        console.error(err);
        res.status(500).render('error', { user: req.session.user });
    }
});

// Messaging Routes
app.get('/messages', requireLogin, async (req, res) => {
    try {
        const messages = await Message.find({
            $or: [
                { sender: req.session.user._id },
                { recipient: req.session.user._id }
            ]
        })
        .sort({ createdAt: -1 })
        .populate('item');
        
        // Check if we have item and recipient parameters for new message
        const itemId = req.query.item;
        const recipientId = req.query.recipient;
        let item = null;
        
        if (itemId && recipientId) {
            item = await Item.findById(itemId);
        }
        
        res.render('messages', { 
            user: req.session.user, 
            messages,
            item,
            recipient: recipientId,
            error: req.query.error || null
        });
    } catch (err) {
        console.error(err);
        res.render('messages', { 
            user: req.session.user, 
            messages: [], 
            error: 'Error loading messages' 
        });
    }
});

app.post('/send-message', requireLogin, async (req, res) => {
    try {
        const { recipient, itemId, content } = req.body;
        
        const recipientUser = await User.findById(recipient);
        if (!recipientUser) {
            return res.redirect('/messages?error=Recipient not found');
        }
        
        const item = await Item.findById(itemId);
        if (!item) {
            return res.redirect('/messages?error=Item not found');
        }
        
        const newMessage = new Message({
            sender: req.session.user._id,
            senderUsername: req.session.user.username,
            recipient,
            recipientUsername: recipientUser.username,
            item: itemId,
            itemTitle: item.title,
            content,
            createdAt: new Date()
        });
        
        await newMessage.save();
        res.redirect('/messages');
    } catch (err) {
        console.error(err);
        res.redirect('/messages?error=Failed to send message');
    }
});

// 404 Handler
app.use((req, res) => {
    res.status(404).render('404', { 
        user: req.session?.user || null,
        error: null
    });
});

// Error Handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('error', { 
        user: req.session?.user || null,
        error: null
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});